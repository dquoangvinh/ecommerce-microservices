package com.ecommerce.user.controller.v1;

import com.ecommerce.common.dto.PageResponse;
import com.ecommerce.common.exception.ResourceNotFoundException;
import com.ecommerce.common.test.BaseWebMvcTest;
import com.ecommerce.user.model.dto.CreateUserRequest;
import com.ecommerce.user.model.dto.UpdateUserRequest;
import com.ecommerce.user.model.dto.UserDto;
import com.ecommerce.user.service.UserService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.http.MediaType;
import org.springframework.security.test.context.support.WithMockUser;

import java.util.List;
import java.util.UUID;

import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doNothing;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(UserController.class)
@DisplayName("UserController Tests")
class UserControllerTest extends BaseWebMvcTest {

    private static final String BASE_URL = "/api/v1/users";

    @MockBean
    private UserService userService;

    private UserDto userDto;
    private CreateUserRequest createUserRequest;
    private UpdateUserRequest updateUserRequest;

    @BeforeEach
    void setUp() {
        UUID userId = UUID.randomUUID();

        userDto = new UserDto();
        userDto.setId(userId);
        userDto.setUsername("testuser");
        userDto.setEmail("test@example.com");
        userDto.setFirstName("John");
        userDto.setLastName("Doe");

        createUserRequest = new CreateUserRequest();
        createUserRequest.setUsername("newuser");
        createUserRequest.setEmail("new@example.com");
        createUserRequest.setPassword("Password123!");
        createUserRequest.setFirstName("Jane");
        createUserRequest.setLastName("Doe");

        updateUserRequest = new UpdateUserRequest();
        updateUserRequest.setFirstName("Updated");
        updateUserRequest.setLastName("Name");
    }

    @Nested
    @DisplayName("POST /api/v1/users")
    class CreateUserEndpoint {

        @Test
        @DisplayName("should create user and return 201")
        @WithMockUser(roles = "ADMIN")
        void shouldCreateUserSuccessfully() throws Exception {
            when(userService.createUser(any(CreateUserRequest.class))).thenReturn(userDto);

            mockMvc.perform(post(BASE_URL)
                            .with(csrf())
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(toJson(createUserRequest)))
                    .andExpect(status().isCreated())
                    .andExpect(jsonPath("$.username", is("testuser")))
                    .andExpect(jsonPath("$.email", is("test@example.com")));

            verify(userService).createUser(any(CreateUserRequest.class));
        }

        @Test
        @DisplayName("should return 400 when request is invalid")
        @WithMockUser(roles = "ADMIN")
        void shouldReturn400WhenInvalidRequest() throws Exception {
            CreateUserRequest invalidRequest = new CreateUserRequest();
            // Missing required fields

            mockMvc.perform(post(BASE_URL)
                            .with(csrf())
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(toJson(invalidRequest)))
                    .andExpect(status().isBadRequest());
        }

        @Test
        @DisplayName("should return 401 when not authenticated")
        void shouldReturn401WhenNotAuthenticated() throws Exception {
            mockMvc.perform(post(BASE_URL)
                            .with(csrf())
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(toJson(createUserRequest)))
                    .andExpect(status().isUnauthorized());
        }
    }

    @Nested
    @DisplayName("GET /api/v1/users/{id}")
    class GetUserByIdEndpoint {

        @Test
        @DisplayName("should return user when found")
        @WithMockUser
        void shouldReturnUserWhenFound() throws Exception {
            UUID userId = userDto.getId();
            when(userService.getUserById(userId)).thenReturn(userDto);

            mockMvc.perform(get(BASE_URL + "/{id}", userId))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.id", is(userId.toString())))
                    .andExpect(jsonPath("$.username", is("testuser")));
        }

        @Test
        @DisplayName("should return 404 when user not found")
        @WithMockUser
        void shouldReturn404WhenUserNotFound() throws Exception {
            UUID userId = UUID.randomUUID();
            when(userService.getUserById(userId))
                    .thenThrow(new ResourceNotFoundException("User", "id", userId));

            mockMvc.perform(get(BASE_URL + "/{id}", userId))
                    .andExpect(status().isNotFound());
        }
    }

    @Nested
    @DisplayName("GET /api/v1/users")
    class GetAllUsersEndpoint {

        @Test
        @DisplayName("should return paginated users")
        @WithMockUser
        void shouldReturnPaginatedUsers() throws Exception {
            PageResponse<UserDto> pageResponse = new PageResponse<>();
            pageResponse.setContent(List.of(userDto));
            pageResponse.setPage(0);
            pageResponse.setSize(10);
            pageResponse.setTotalElements(1);
            pageResponse.setTotalPages(1);

            when(userService.getAllUsers(any())).thenReturn(pageResponse);

            mockMvc.perform(get(BASE_URL)
                            .param("page", "0")
                            .param("size", "10"))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.content", hasSize(1)))
                    .andExpect(jsonPath("$.totalElements", is(1)));
        }
    }

    @Nested
    @DisplayName("PUT /api/v1/users/{id}")
    class UpdateUserEndpoint {

        @Test
        @DisplayName("should update user successfully")
        @WithMockUser
        void shouldUpdateUserSuccessfully() throws Exception {
            UUID userId = userDto.getId();
            when(userService.updateUser(eq(userId), any(UpdateUserRequest.class))).thenReturn(userDto);

            mockMvc.perform(put(BASE_URL + "/{id}", userId)
                            .with(csrf())
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(toJson(updateUserRequest)))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.username", is("testuser")));

            verify(userService).updateUser(eq(userId), any(UpdateUserRequest.class));
        }

        @Test
        @DisplayName("should return 404 when user not found")
        @WithMockUser
        void shouldReturn404WhenUserNotFound() throws Exception {
            UUID userId = UUID.randomUUID();
            when(userService.updateUser(eq(userId), any(UpdateUserRequest.class)))
                    .thenThrow(new ResourceNotFoundException("User", "id", userId));

            mockMvc.perform(put(BASE_URL + "/{id}", userId)
                            .with(csrf())
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(toJson(updateUserRequest)))
                    .andExpect(status().isNotFound());
        }
    }

    @Nested
    @DisplayName("DELETE /api/v1/users/{id}")
    class DeleteUserEndpoint {

        @Test
        @DisplayName("should delete user successfully")
        @WithMockUser(roles = "ADMIN")
        void shouldDeleteUserSuccessfully() throws Exception {
            UUID userId = userDto.getId();
            doNothing().when(userService).deleteUser(userId);

            mockMvc.perform(delete(BASE_URL + "/{id}", userId)
                            .with(csrf()))
                    .andExpect(status().isNoContent());

            verify(userService).deleteUser(userId);
        }

        @Test
        @DisplayName("should return 404 when user not found")
        @WithMockUser(roles = "ADMIN")
        void shouldReturn404WhenUserNotFound() throws Exception {
            UUID userId = UUID.randomUUID();
            doThrow(new ResourceNotFoundException("User", "id", userId))
                    .when(userService).deleteUser(userId);

            mockMvc.perform(delete(BASE_URL + "/{id}", userId)
                            .with(csrf()))
                    .andExpect(status().isNotFound());
        }

        @Test
        @DisplayName("should return 403 when user is not admin")
        @WithMockUser(roles = "USER")
        void shouldReturn403WhenNotAdmin() throws Exception {
            UUID userId = userDto.getId();

            mockMvc.perform(delete(BASE_URL + "/{id}", userId)
                            .with(csrf()))
                    .andExpect(status().isForbidden());
        }
    }
}
