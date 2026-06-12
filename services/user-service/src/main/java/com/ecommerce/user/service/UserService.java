package com.ecommerce.user.service;

import com.ecommerce.common.dto.PageResponse;
import com.ecommerce.common.exception.BusinessException;
import com.ecommerce.common.exception.DuplicateResourceException;
import com.ecommerce.common.exception.ResourceNotFoundException;
import com.ecommerce.event.base.EventTopics;
import com.ecommerce.event.config.EventMetadataBuilder;
import com.ecommerce.event.outbox.OutboxEventPublisher;
import com.ecommerce.event.dto.UserUpdatedEvent;
import com.ecommerce.user.mapper.UserMapper;
import com.ecommerce.user.model.dto.CreateUserRequest;
import com.ecommerce.user.model.dto.UpdateUserRequest;
import com.ecommerce.user.model.dto.UserDto;
import com.ecommerce.user.model.entity.LoginAudit;
import com.ecommerce.user.model.entity.Role;
import com.ecommerce.user.model.entity.User;
import com.ecommerce.user.repository.LoginAuditRepository;
import com.ecommerce.user.repository.RoleRepository;
import com.ecommerce.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.Map;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class UserService {

    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final UserMapper userMapper;
    private final KeycloakAdminService keycloakAdminService;
    private final OutboxEventPublisher outboxEventPublisher;
    private final LoginAuditRepository loginAuditRepository;

    /**
     * Create a new user account in Keycloak (auth) and PostgreSQL (profile).
     *
     * <p>Flow:</p>
     * <ol>
     *   <li>Validate input and check for duplicate email</li>
     *   <li>Create user in Keycloak via Admin REST API → get Keycloak UUID</li>
     *   <li>Create profile record in PostgreSQL with Keycloak UUID as primary key</li>
     *   <li>Publish USER_CREATED event for notification-service</li>
     * </ol>
     *
     * @param request User details (fullName, email, password)
     * @return Created user DTO
     */
    @Transactional
    public UserDto createUser(CreateUserRequest request) {
        log.info("Creating user with email: {}", request.getEmail());

        // Normalize inputs
        request.setFullName(request.getFullName().trim());
        request.setEmail(request.getEmail().trim().toLowerCase());

        // Check for duplicate email in local DB
        if (userRepository.existsByEmail(request.getEmail())) {
            throw new DuplicateResourceException("User", "email", request.getEmail());
        }

        // Parse name
        String fullName = request.getFullName();
        String firstName = fullName;
        String lastName = "";
        int lastSpace = fullName.lastIndexOf(' ');
        if (lastSpace > 0) {
            firstName = fullName.substring(0, lastSpace);
            lastName = fullName.substring(lastSpace + 1);
        }

        // 1. Create user in Keycloak (auth provider) — Keycloak handles password hashing
        String keycloakUserId = keycloakAdminService.createUser(
                request.getEmail(),
                request.getPassword(),
                firstName,
                lastName
        );

        // 2. Create profile record in PostgreSQL with Keycloak UUID as primary key
        //    Wrapped in try-catch for compensating transaction: if local DB fails,
        //    roll back the Keycloak user to avoid orphaned identity records.
        try {
            User user = userMapper.toEntity(request);
            user.setId(UUID.fromString(keycloakUserId));
            user.setPassword(null); // Password managed by Keycloak, not stored locally
            user.setStatus(User.UserStatus.ACTIVE);
            user.setEmailVerified(true);

            // Assign default role
            Role userRole = roleRepository.findByName(Role.RoleName.ROLE_USER)
                    .orElseThrow(() -> new ResourceNotFoundException("Role", "name", "ROLE_USER"));
            user.addRole(userRole);

            // Save profile
            user = userRepository.save(user);
            log.info("User created: keycloakId={}, email={}", keycloakUserId, user.getEmail());

            // 3. Publish event for notification-service to send welcome email
            outboxEventPublisher.publish(EventTopics.USER_CREATED, user.getId().toString(), Map.of(
                    "userId", user.getId().toString(),
                    "email", user.getEmail(),
                    "fullName", user.getFullName() != null ? user.getFullName() : "",
                    "firstName", user.getFirstName() != null ? user.getFirstName() : ""
            ));

            return userMapper.toDto(user);
        } catch (Exception e) {
            // Compensating transaction: delete Keycloak user to maintain consistency
            log.error("Local DB save failed after Keycloak user creation. Rolling back Keycloak user: {}", keycloakUserId, e);
            try {
                keycloakAdminService.deleteUser(keycloakUserId);
                log.info("Compensating transaction succeeded: Keycloak user {} deleted", keycloakUserId);
            } catch (Exception rollbackEx) {
                log.error("CRITICAL: Compensating transaction failed — orphaned Keycloak user: {}. Manual cleanup required.", keycloakUserId, rollbackEx);
            }
            throw e;
        }
    }

    @Transactional(readOnly = true)
    public UserDto getUserById(UUID id) {
        log.debug("Fetching user by id: {}", id);
        User user = userRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("User", "id", id));
        return userMapper.toDto(user);
    }

    @Transactional(readOnly = true)
    public UserDto getUserByUsername(String username) {
        log.debug("Fetching user by username: {}", username);
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResourceNotFoundException("User", "username", username));
        return userMapper.toDto(user);
    }

    @Transactional(readOnly = true)
    public PageResponse<UserDto> getAllUsers(Pageable pageable) {
        log.debug("Fetching all users with pageable: {}", pageable);
        Page<User> users = userRepository.findAllActive(pageable);
        return PageResponse.from(users, userMapper::toDto);
    }

    @Transactional(readOnly = true)
    public PageResponse<UserDto> searchUsers(String keyword, Pageable pageable) {
        log.debug("Searching users with keyword: {}", keyword);
        Page<User> users = userRepository.searchUsers(keyword, pageable);
        return PageResponse.from(users, userMapper::toDto);
    }

    @Transactional
    public UserDto updateUser(UUID id, UpdateUserRequest request) {
        log.info("Updating user with id: {}", id);

        User user = userRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("User", "id", id));

        // Check email uniqueness if changed
        if (request.getEmail() != null && !request.getEmail().equals(user.getEmail())) {
            if (userRepository.existsByEmail(request.getEmail())) {
                throw new DuplicateResourceException("User", "email", request.getEmail());
            }
        }

        userMapper.updateUserFromRequest(request, user);
        user = userRepository.save(user);
        log.info("User updated successfully: {}", id);

        // Publish event
        UserUpdatedEvent event = UserUpdatedEvent.builder()
                .metadata(EventMetadataBuilder.build("UserUpdatedEvent", "user-service"))
                .userId(user.getId().toString())
                .username(user.getUsername())
                .email(user.getEmail())
                .firstName(user.getFirstName())
                .lastName(user.getLastName())
                .build();
        outboxEventPublisher.publish(EventTopics.USER_UPDATED, user.getId().toString(), event);

        return userMapper.toDto(user);
    }

    @Transactional
    public void deleteUser(UUID id) {
        log.info("Deleting user with id: {}", id);
        User user = userRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("User", "id", id));

        // Soft delete
        user.setDeleted(true);
        user.setStatus(User.UserStatus.DEACTIVATED);
        userRepository.save(user);
        log.info("User soft deleted: {}", id);
    }

    @Transactional
    public UserDto updateUserStatus(UUID id, String statusStr) {
        User.UserStatus status = User.UserStatus.valueOf(statusStr);
        User user = userRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("User", "id", id));
        user.setStatus(status);
        userRepository.save(user);
        log.info("User status updated: id={}, status={}", id, status);
        return userMapper.toDto(user);
    }

    @Transactional
    public void changeUserStatus(UUID id, User.UserStatus status) {
        log.info("Changing user status: id={}, status={}", id, status);
        User user = userRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("User", "id", id));

        user.setStatus(status);
        userRepository.save(user);
        log.info("User status changed successfully");
    }

    /**
     * Find or create a local profile for a Keycloak user.
     *
     * <p>Called when a user logs in via Keycloak for the first time and no local
     * profile exists yet (e.g., users created directly in Keycloak admin console).</p>
     *
     * <p>Uses a separate {@code keycloak_id} column (not the JPA primary key) to store
     * the Keycloak UUID. This decouples internal DB identity from external IdP identity,
     * avoiding conflicts with Hibernate's {@code @GeneratedValue} ID strategy.</p>
     *
     * <p>Handles concurrent tab race condition: the UNIQUE constraint on {@code keycloak_id}
     * prevents duplicate inserts. The loser retries with findByKeycloakId.</p>
     *
     * @param keycloakUserId Keycloak user UUID (from JWT 'sub' claim)
     * @param email          User's email from Keycloak token
     * @param name           User's display name from Keycloak token
     * @return User profile DTO
     */
    @Transactional
    public UserDto findOrCreateProfile(UUID keycloakUserId, String email, String name) {
        return userRepository.findByKeycloakId(keycloakUserId)
                .map(userMapper::toDto)
                .orElseGet(() -> {
                    try {
                        log.info("Creating local profile for Keycloak user: {}", keycloakUserId);
                        User user = new User();
                        user.setKeycloakId(keycloakUserId);
                        user.setEmail(email);
                        user.setFullName(name);
                        user.setStatus(User.UserStatus.ACTIVE);
                        user.setEmailVerified(true);

                        Role userRole = roleRepository.findByName(Role.RoleName.ROLE_USER)
                                .orElseThrow(() -> new ResourceNotFoundException("Role", "name", "ROLE_USER"));
                        user.addRole(userRole);

                        User savedUser = userRepository.save(user);

                        // Publish USER_CREATED event (same transaction via outbox)
                        outboxEventPublisher.publish(EventTopics.USER_CREATED, savedUser.getId().toString(), Map.of(
                                "userId", savedUser.getId().toString(),
                                "email", savedUser.getEmail(),
                                "fullName", savedUser.getFullName() != null ? savedUser.getFullName() : "",
                                "firstName", savedUser.getFirstName() != null ? savedUser.getFirstName() : ""
                        ));

                        return userMapper.toDto(savedUser);
                    } catch (DataIntegrityViolationException e) {
                        // Concurrent tab race condition: another request created the profile first
                        log.warn("DataIntegrityViolation creating profile for user {}: {}", keycloakUserId, e.getMostSpecificCause().getMessage());
                        return userRepository.findByKeycloakId(keycloakUserId)
                                .map(userMapper::toDto)
                                .orElseThrow(() -> new ResourceNotFoundException("User", "keycloakId", keycloakUserId));
                    }
                });
    }

    /**
     * Stamp the last login time and write a successful-login audit row.
     *
     * <p>Called from the /ensure-profile endpoint (invoked by the frontend on
     * every NextAuth signin), which is the single existing post-login hook
     * into user-service. Before this, the {@code last_login_at} column was
     * populated only by V1 seed data — real ongoing logins never updated it,
     * and the {@code login_audit} table remained empty despite its entity +
     * factory methods being shipped.</p>
     */
    @Transactional
    public void recordLoginActivity(UUID userId, String ipAddress, String userAgent) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User", "id", userId));
        user.setLastLoginAt(Instant.now());
        userRepository.save(user);
        loginAuditRepository.save(LoginAudit.loginSuccess(user, ipAddress, userAgent));
    }

}
