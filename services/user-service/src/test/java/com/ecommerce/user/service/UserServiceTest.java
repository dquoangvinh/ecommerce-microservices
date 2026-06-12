package com.ecommerce.user.service;

import com.ecommerce.common.exception.DuplicateResourceException;
import com.ecommerce.common.exception.ResourceNotFoundException;
import com.ecommerce.common.test.BaseUnitTest;
import com.ecommerce.event.outbox.OutboxEventPublisher;
import com.ecommerce.event.dto.UserCreatedEvent;
import com.ecommerce.user.mapper.UserMapper;
import com.ecommerce.user.model.dto.CreateUserRequest;
import com.ecommerce.user.model.dto.UpdateUserRequest;
import com.ecommerce.user.model.dto.UserDto;
import com.ecommerce.user.model.entity.Role;
import com.ecommerce.user.model.entity.User;
import com.ecommerce.user.repository.RoleRepository;
import com.ecommerce.user.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.mockito.Captor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@DisplayName("UserService Unit Tests")
class UserServiceTest extends BaseUnitTest {

    @Mock
    private UserRepository userRepository;

    @Mock
    private RoleRepository roleRepository;

    @Mock
    private UserMapper userMapper;

    @Mock
    private PasswordEncoder passwordEncoder;

    @Mock
    private OutboxEventPublisher outboxEventPublisher;

    @InjectMocks
    private UserService userService;

    @Captor
    private ArgumentCaptor<User> userCaptor;

    @Captor
    private ArgumentCaptor<UserCreatedEvent> eventCaptor;

    private CreateUserRequest createUserRequest;
    private User user;
    private UserDto userDto;
    private Role userRole;

    @BeforeEach
    void setUp() {
        // Setup test data
        createUserRequest = new CreateUserRequest();
        createUserRequest.setUsername("testuser");
        createUserRequest.setEmail("test@example.com");
        createUserRequest.setPassword("password123");
        createUserRequest.setFirstName("John");
        createUserRequest.setLastName("Doe");

        user = User.builder()
                .username("testuser")
                .email("test@example.com")
                .password("encoded_password")
                .firstName("John")
                .lastName("Doe")
                .status(User.UserStatus.ACTIVE)
                .build();
        user.setId(UUID.randomUUID());

        userDto = new UserDto();
        userDto.setId(user.getId());
        userDto.setUsername(user.getUsername());
        userDto.setEmail(user.getEmail());
        userDto.setFirstName(user.getFirstName());
        userDto.setLastName(user.getLastName());

        userRole = new Role();
        userRole.setId(UUID.randomUUID());
        userRole.setName(Role.RoleName.ROLE_USER);
    }

    @Nested
    @DisplayName("createUser")
    class CreateUser {

        @Test
        @DisplayName("should create user successfully when all data is valid")
        void shouldCreateUserSuccessfully() {
            // Given
            when(userRepository.existsByUsername(anyString())).thenReturn(false);
            when(userRepository.existsByEmail(anyString())).thenReturn(false);
            when(userMapper.toEntity(any(CreateUserRequest.class))).thenReturn(user);
            when(passwordEncoder.encode(anyString())).thenReturn("encoded_password");
            when(roleRepository.findByName(Role.RoleName.ROLE_USER)).thenReturn(Optional.of(userRole));
            when(userRepository.save(any(User.class))).thenReturn(user);
            when(userMapper.toDto(any(User.class))).thenReturn(userDto);

            // When
            UserDto result = userService.createUser(createUserRequest);

            // Then
            assertThat(result).isNotNull();
            assertThat(result.getUsername()).isEqualTo("testuser");
            assertThat(result.getEmail()).isEqualTo("test@example.com");

            verify(userRepository).save(userCaptor.capture());
            User savedUser = userCaptor.getValue();
            assertThat(savedUser.getPassword()).isEqualTo("encoded_password");
            assertThat(savedUser.getStatus()).isEqualTo(User.UserStatus.ACTIVE);

            verify(outboxEventPublisher).publish(anyString(), anyString(), any(UserCreatedEvent.class));
        }

        @Test
        @DisplayName("should throw DuplicateResourceException when username already exists")
        void shouldThrowExceptionWhenUsernameExists() {
            // Given
            when(userRepository.existsByUsername("testuser")).thenReturn(true);

            // When/Then
            assertThatThrownBy(() -> userService.createUser(createUserRequest))
                    .isInstanceOf(DuplicateResourceException.class)
                    .hasMessageContaining("username")
                    .hasMessageContaining("testuser");

            verify(userRepository, never()).save(any());
            verify(outboxEventPublisher, never()).publish(anyString(), any());
        }

        @Test
        @DisplayName("should throw DuplicateResourceException when email already exists")
        void shouldThrowExceptionWhenEmailExists() {
            // Given
            when(userRepository.existsByUsername(anyString())).thenReturn(false);
            when(userRepository.existsByEmail("test@example.com")).thenReturn(true);

            // When/Then
            assertThatThrownBy(() -> userService.createUser(createUserRequest))
                    .isInstanceOf(DuplicateResourceException.class)
                    .hasMessageContaining("email")
                    .hasMessageContaining("test@example.com");

            verify(userRepository, never()).save(any());
        }

        @Test
        @DisplayName("should throw ResourceNotFoundException when default role not found")
        void shouldThrowExceptionWhenRoleNotFound() {
            // Given
            when(userRepository.existsByUsername(anyString())).thenReturn(false);
            when(userRepository.existsByEmail(anyString())).thenReturn(false);
            when(userMapper.toEntity(any(CreateUserRequest.class))).thenReturn(user);
            when(passwordEncoder.encode(anyString())).thenReturn("encoded_password");
            when(roleRepository.findByName(Role.RoleName.ROLE_USER)).thenReturn(Optional.empty());

            // When/Then
            assertThatThrownBy(() -> userService.createUser(createUserRequest))
                    .isInstanceOf(ResourceNotFoundException.class)
                    .hasMessageContaining("Role");
        }
    }

    @Nested
    @DisplayName("getUserById")
    class GetUserById {

        @Test
        @DisplayName("should return user when found")
        void shouldReturnUserWhenFound() {
            // Given
            UUID userId = user.getId();
            when(userRepository.findById(userId)).thenReturn(Optional.of(user));
            when(userMapper.toDto(user)).thenReturn(userDto);

            // When
            UserDto result = userService.getUserById(userId);

            // Then
            assertThat(result).isNotNull();
            assertThat(result.getId()).isEqualTo(userId);
            assertThat(result.getUsername()).isEqualTo("testuser");
        }

        @Test
        @DisplayName("should throw ResourceNotFoundException when user not found")
        void shouldThrowExceptionWhenUserNotFound() {
            // Given
            UUID userId = UUID.randomUUID();
            when(userRepository.findById(userId)).thenReturn(Optional.empty());

            // When/Then
            assertThatThrownBy(() -> userService.getUserById(userId))
                    .isInstanceOf(ResourceNotFoundException.class)
                    .hasMessageContaining("User")
                    .hasMessageContaining("id");
        }
    }

    @Nested
    @DisplayName("updateUser")
    class UpdateUser {

        private UpdateUserRequest updateRequest;

        @BeforeEach
        void setUp() {
            updateRequest = new UpdateUserRequest();
            updateRequest.setFirstName("Jane");
            updateRequest.setLastName("Smith");
            updateRequest.setEmail("newemail@example.com");
        }

        @Test
        @DisplayName("should update user successfully")
        void shouldUpdateUserSuccessfully() {
            // Given
            UUID userId = user.getId();
            when(userRepository.findById(userId)).thenReturn(Optional.of(user));
            when(userRepository.existsByEmail("newemail@example.com")).thenReturn(false);
            when(userRepository.save(any(User.class))).thenReturn(user);
            when(userMapper.toDto(any(User.class))).thenReturn(userDto);

            // When
            UserDto result = userService.updateUser(userId, updateRequest);

            // Then
            assertThat(result).isNotNull();
            verify(userMapper).updateUserFromRequest(eq(updateRequest), any(User.class));
            verify(userRepository).save(any(User.class));
            verify(outboxEventPublisher).publish(anyString(), any());
        }

        @Test
        @DisplayName("should throw DuplicateResourceException when new email already exists")
        void shouldThrowExceptionWhenNewEmailExists() {
            // Given
            UUID userId = user.getId();
            when(userRepository.findById(userId)).thenReturn(Optional.of(user));
            when(userRepository.existsByEmail("newemail@example.com")).thenReturn(true);

            // When/Then
            assertThatThrownBy(() -> userService.updateUser(userId, updateRequest))
                    .isInstanceOf(DuplicateResourceException.class)
                    .hasMessageContaining("email");
        }

        @Test
        @DisplayName("should not check email uniqueness when email unchanged")
        void shouldNotCheckEmailWhenUnchanged() {
            // Given
            UUID userId = user.getId();
            updateRequest.setEmail(user.getEmail()); // Same email
            when(userRepository.findById(userId)).thenReturn(Optional.of(user));
            when(userRepository.save(any(User.class))).thenReturn(user);
            when(userMapper.toDto(any(User.class))).thenReturn(userDto);

            // When
            userService.updateUser(userId, updateRequest);

            // Then
            verify(userRepository, never()).existsByEmail(anyString());
        }
    }

    @Nested
    @DisplayName("deleteUser")
    class DeleteUser {

        @Test
        @DisplayName("should soft delete user successfully")
        void shouldSoftDeleteUserSuccessfully() {
            // Given
            UUID userId = user.getId();
            when(userRepository.findById(userId)).thenReturn(Optional.of(user));

            // When
            userService.deleteUser(userId);

            // Then
            verify(userRepository).save(userCaptor.capture());
            User deletedUser = userCaptor.getValue();
            assertThat(deletedUser.isDeleted()).isTrue();
            assertThat(deletedUser.getStatus()).isEqualTo(User.UserStatus.DEACTIVATED);
        }

        @Test
        @DisplayName("should throw ResourceNotFoundException when user not found")
        void shouldThrowExceptionWhenUserNotFound() {
            // Given
            UUID userId = UUID.randomUUID();
            when(userRepository.findById(userId)).thenReturn(Optional.empty());

            // When/Then
            assertThatThrownBy(() -> userService.deleteUser(userId))
                    .isInstanceOf(ResourceNotFoundException.class);
        }
    }

    @Nested
    @DisplayName("changeUserStatus")
    class ChangeUserStatus {

        @Test
        @DisplayName("should change user status successfully")
        void shouldChangeStatusSuccessfully() {
            // Given
            UUID userId = user.getId();
            when(userRepository.findById(userId)).thenReturn(Optional.of(user));

            // When
            userService.changeUserStatus(userId, User.UserStatus.SUSPENDED);

            // Then
            verify(userRepository).save(userCaptor.capture());
            assertThat(userCaptor.getValue().getStatus()).isEqualTo(User.UserStatus.SUSPENDED);
        }
    }
}
