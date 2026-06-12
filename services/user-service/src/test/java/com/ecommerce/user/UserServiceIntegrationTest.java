package com.ecommerce.user;

import com.ecommerce.common.test.BaseIntegrationTest;
import com.ecommerce.user.model.dto.CreateUserRequest;
import com.ecommerce.user.model.dto.UserDto;
import com.ecommerce.user.model.entity.Role;
import com.ecommerce.user.model.entity.User;
import com.ecommerce.user.repository.RoleRepository;
import com.ecommerce.user.repository.UserRepository;
import com.ecommerce.user.service.UserService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Integration tests for UserService with real database.
 * Uses Testcontainers for PostgreSQL, Redis, and Kafka.
 */
@SpringBootTest
@ActiveProfiles("test")
@Transactional
@DisplayName("User Service Integration Tests")
class UserServiceIntegrationTest extends BaseIntegrationTest {

    @Autowired
    private UserService userService;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private RoleRepository roleRepository;

    @BeforeEach
    void setUp() {
        // Ensure default role exists
        if (roleRepository.findByName(Role.RoleName.ROLE_USER).isEmpty()) {
            Role userRole = new Role();
            userRole.setName(Role.RoleName.ROLE_USER);
            userRole.setDescription("Default user role");
            roleRepository.save(userRole);
        }
    }

    @Test
    @DisplayName("should create user and persist to database")
    void shouldCreateUserAndPersist() {
        // Given
        CreateUserRequest request = new CreateUserRequest();
        request.setUsername("integrationuser");
        request.setEmail("integration@test.com");
        request.setPassword("SecurePass123!");
        request.setFirstName("Integration");
        request.setLastName("Test");

        // When
        UserDto result = userService.createUser(request);

        // Then
        assertThat(result).isNotNull();
        assertThat(result.getId()).isNotNull();
        assertThat(result.getUsername()).isEqualTo("integrationuser");

        // Verify persistence
        Optional<User> savedUser = userRepository.findByUsername("integrationuser");
        assertThat(savedUser).isPresent();
        assertThat(savedUser.get().getEmail()).isEqualTo("integration@test.com");
        assertThat(savedUser.get().getStatus()).isEqualTo(User.UserStatus.ACTIVE);
        assertThat(savedUser.get().getRoles()).hasSize(1);
    }

    @Test
    @DisplayName("should retrieve user by id")
    void shouldRetrieveUserById() {
        // Given
        CreateUserRequest request = new CreateUserRequest();
        request.setUsername("retrieveuser");
        request.setEmail("retrieve@test.com");
        request.setPassword("SecurePass123!");

        UserDto created = userService.createUser(request);

        // When
        UserDto retrieved = userService.getUserById(created.getId());

        // Then
        assertThat(retrieved).isNotNull();
        assertThat(retrieved.getId()).isEqualTo(created.getId());
        assertThat(retrieved.getUsername()).isEqualTo("retrieveuser");
    }

    @Test
    @DisplayName("should soft delete user")
    void shouldSoftDeleteUser() {
        // Given
        CreateUserRequest request = new CreateUserRequest();
        request.setUsername("deleteuser");
        request.setEmail("delete@test.com");
        request.setPassword("SecurePass123!");

        UserDto created = userService.createUser(request);

        // When
        userService.deleteUser(created.getId());

        // Then
        Optional<User> deletedUser = userRepository.findById(created.getId());
        assertThat(deletedUser).isPresent();
        assertThat(deletedUser.get().isDeleted()).isTrue();
        assertThat(deletedUser.get().getStatus()).isEqualTo(User.UserStatus.DEACTIVATED);
    }
}
