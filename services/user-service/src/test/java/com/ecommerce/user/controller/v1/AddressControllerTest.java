package com.ecommerce.user.controller.v1;

import com.ecommerce.common.exception.ResourceNotFoundException;
import com.ecommerce.common.test.BaseWebMvcTest;
import com.ecommerce.user.model.dto.AddressDto;
import com.ecommerce.user.model.dto.CreateAddressRequest;
import com.ecommerce.user.model.dto.UpdateAddressRequest;
import com.ecommerce.user.model.entity.Address;
import com.ecommerce.user.model.entity.User;
import com.ecommerce.user.repository.UserRepository;
import com.ecommerce.user.service.AddressService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.http.MediaType;
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors;

import java.time.Instant;
import java.util.Collections;
import java.util.List;
import java.util.Optional;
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
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(AddressController.class)
@DisplayName("AddressController Tests")
class AddressControllerTest extends BaseWebMvcTest {

    private static final String ME_URL = "/api/v1/users/me/addresses";
    private static final String ADMIN_URL = "/api/v1/admin/users/{userId}/addresses";

    @MockBean
    private AddressService addressService;

    @MockBean
    private UserRepository userRepository;

    private UUID keycloakId;
    private UUID internalUserId;
    private UUID addressId;
    private User user;
    private AddressDto addressDto;
    private CreateAddressRequest createRequest;
    private UpdateAddressRequest updateRequest;

    @BeforeEach
    void setUp() {
        keycloakId = UUID.randomUUID();
        internalUserId = UUID.randomUUID();
        addressId = UUID.randomUUID();

        user = new User();
        user.setId(internalUserId);
        user.setKeycloakId(keycloakId);

        addressDto = AddressDto.builder()
                .id(addressId)
                .fullName("John Doe")
                .phone("0912345678")
                .addressLine1("123 Main St")
                .addressLine2("Apt 4")
                .city("Ho Chi Minh City")
                .district("District 1")
                .ward("Ben Nghe Ward")
                .postalCode("700000")
                .country("Vietnam")
                .type(Address.AddressType.SHIPPING)
                .isDefault(true)
                .createdAt(Instant.now())
                .updatedAt(Instant.now())
                .build();

        createRequest = CreateAddressRequest.builder()
                .fullName("John Doe")
                .phone("0912345678")
                .addressLine1("123 Main St")
                .city("Ho Chi Minh City")
                .district("District 1")
                .ward("Ben Nghe Ward")
                .postalCode("700000")
                .country("Vietnam")
                .isDefault(false)
                .build();

        updateRequest = UpdateAddressRequest.builder()
                .fullName("Jane Doe")
                .phone("0987654321")
                .addressLine1("456 New St")
                .city("Hanoi")
                .build();
    }

    private SecurityMockMvcRequestPostProcessors.JwtRequestPostProcessor jwtForUser() {
        return jwt().jwt(j -> j.subject(keycloakId.toString()));
    }

    private SecurityMockMvcRequestPostProcessors.JwtRequestPostProcessor jwtForAdmin() {
        return jwt().jwt(j -> j
                .subject(UUID.randomUUID().toString())
                .claim("realm_access", java.util.Map.of("roles", List.of("ADMIN")))
        );
    }

    private void mockUserResolution() {
        when(userRepository.findByKeycloakId(keycloakId)).thenReturn(Optional.of(user));
    }

    // ──────────────────────────────────────────────────────────────────
    // /api/v1/users/me/addresses — authenticated user endpoints
    // ──────────────────────────────────────────────────────────────────

    @Nested
    @DisplayName("GET /api/v1/users/me/addresses")
    class GetMyAddresses {

        @Test
        @DisplayName("should return addresses for authenticated user")
        void shouldReturnAddresses() throws Exception {
            mockUserResolution();
            when(addressService.getUserAddresses(internalUserId)).thenReturn(List.of(addressDto));

            mockMvc.perform(get(ME_URL)
                            .with(jwtForUser()))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.success", is(true)))
                    .andExpect(jsonPath("$.data", hasSize(1)))
                    .andExpect(jsonPath("$.data[0].fullName", is("John Doe")))
                    .andExpect(jsonPath("$.data[0].phone", is("0912345678")));

            verify(addressService).getUserAddresses(internalUserId);
        }

        @Test
        @DisplayName("should return empty list when user has no addresses")
        void shouldReturnEmptyList() throws Exception {
            mockUserResolution();
            when(addressService.getUserAddresses(internalUserId)).thenReturn(Collections.emptyList());

            mockMvc.perform(get(ME_URL)
                            .with(jwtForUser()))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.success", is(true)))
                    .andExpect(jsonPath("$.data", hasSize(0)));
        }

        @Test
        @DisplayName("should return 401 when not authenticated")
        void shouldReturn401WhenNotAuthenticated() throws Exception {
            mockMvc.perform(get(ME_URL))
                    .andExpect(status().isUnauthorized());
        }

        @Test
        @DisplayName("should return 404 when user not found in database")
        void shouldReturn404WhenUserNotFound() throws Exception {
            when(userRepository.findByKeycloakId(keycloakId)).thenReturn(Optional.empty());

            mockMvc.perform(get(ME_URL)
                            .with(jwtForUser()))
                    .andExpect(status().isNotFound());
        }
    }

    @Nested
    @DisplayName("POST /api/v1/users/me/addresses")
    class CreateMyAddress {

        @Test
        @DisplayName("should create address successfully")
        void shouldCreateAddress() throws Exception {
            mockUserResolution();
            when(addressService.createAddress(eq(internalUserId), any(CreateAddressRequest.class)))
                    .thenReturn(addressDto);

            mockMvc.perform(post(ME_URL)
                            .with(jwtForUser())
                            .with(csrf())
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(toJson(createRequest)))
                    .andExpect(status().isCreated())
                    .andExpect(jsonPath("$.success", is(true)))
                    .andExpect(jsonPath("$.data.fullName", is("John Doe")))
                    .andExpect(jsonPath("$.message", is("Address created successfully")));

            verify(addressService).createAddress(eq(internalUserId), any(CreateAddressRequest.class));
        }

        @Test
        @DisplayName("should return 400 when full name is missing")
        void shouldReturn400WhenFullNameMissing() throws Exception {
            mockUserResolution();
            createRequest.setFullName(null);

            mockMvc.perform(post(ME_URL)
                            .with(jwtForUser())
                            .with(csrf())
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(toJson(createRequest)))
                    .andExpect(status().isBadRequest());
        }

        @Test
        @DisplayName("should return 400 when phone is missing")
        void shouldReturn400WhenPhoneMissing() throws Exception {
            mockUserResolution();
            createRequest.setPhone(null);

            mockMvc.perform(post(ME_URL)
                            .with(jwtForUser())
                            .with(csrf())
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(toJson(createRequest)))
                    .andExpect(status().isBadRequest());
        }

        @Test
        @DisplayName("should return 400 when phone format is invalid")
        void shouldReturn400WhenPhoneFormatInvalid() throws Exception {
            mockUserResolution();
            createRequest.setPhone("12345");

            mockMvc.perform(post(ME_URL)
                            .with(jwtForUser())
                            .with(csrf())
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(toJson(createRequest)))
                    .andExpect(status().isBadRequest());
        }

        @Test
        @DisplayName("should return 400 when address line 1 is missing")
        void shouldReturn400WhenAddressLine1Missing() throws Exception {
            mockUserResolution();
            createRequest.setAddressLine1(null);

            mockMvc.perform(post(ME_URL)
                            .with(jwtForUser())
                            .with(csrf())
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(toJson(createRequest)))
                    .andExpect(status().isBadRequest());
        }

        @Test
        @DisplayName("should return 400 when city is missing")
        void shouldReturn400WhenCityMissing() throws Exception {
            mockUserResolution();
            createRequest.setCity(null);

            mockMvc.perform(post(ME_URL)
                            .with(jwtForUser())
                            .with(csrf())
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(toJson(createRequest)))
                    .andExpect(status().isBadRequest());
        }

        @Test
        @DisplayName("should return 401 when not authenticated")
        void shouldReturn401WhenNotAuthenticated() throws Exception {
            mockMvc.perform(post(ME_URL)
                            .with(csrf())
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(toJson(createRequest)))
                    .andExpect(status().isUnauthorized());
        }
    }

    @Nested
    @DisplayName("PUT /api/v1/users/me/addresses/{addressId}")
    class UpdateMyAddress {

        @Test
        @DisplayName("should update address successfully")
        void shouldUpdateAddress() throws Exception {
            mockUserResolution();
            when(addressService.updateAddress(eq(internalUserId), eq(addressId), any(UpdateAddressRequest.class)))
                    .thenReturn(addressDto);

            mockMvc.perform(put(ME_URL + "/{addressId}", addressId)
                            .with(jwtForUser())
                            .with(csrf())
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(toJson(updateRequest)))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.success", is(true)))
                    .andExpect(jsonPath("$.message", is("Address updated successfully")));

            verify(addressService).updateAddress(eq(internalUserId), eq(addressId), any(UpdateAddressRequest.class));
        }

        @Test
        @DisplayName("should return 404 when address not found")
        void shouldReturn404WhenAddressNotFound() throws Exception {
            mockUserResolution();
            when(addressService.updateAddress(eq(internalUserId), eq(addressId), any(UpdateAddressRequest.class)))
                    .thenThrow(new ResourceNotFoundException("Address", "id", addressId));

            mockMvc.perform(put(ME_URL + "/{addressId}", addressId)
                            .with(jwtForUser())
                            .with(csrf())
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(toJson(updateRequest)))
                    .andExpect(status().isNotFound());
        }

        @Test
        @DisplayName("should return 400 when phone format is invalid on update")
        void shouldReturn400WhenPhoneFormatInvalid() throws Exception {
            mockUserResolution();
            updateRequest.setPhone("invalid");

            mockMvc.perform(put(ME_URL + "/{addressId}", addressId)
                            .with(jwtForUser())
                            .with(csrf())
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(toJson(updateRequest)))
                    .andExpect(status().isBadRequest());
        }
    }

    @Nested
    @DisplayName("DELETE /api/v1/users/me/addresses/{addressId}")
    class DeleteMyAddress {

        @Test
        @DisplayName("should delete address successfully")
        void shouldDeleteAddress() throws Exception {
            mockUserResolution();
            doNothing().when(addressService).deleteAddress(internalUserId, addressId);

            mockMvc.perform(delete(ME_URL + "/{addressId}", addressId)
                            .with(jwtForUser())
                            .with(csrf()))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.success", is(true)))
                    .andExpect(jsonPath("$.message", is("Address deleted successfully")));

            verify(addressService).deleteAddress(internalUserId, addressId);
        }

        @Test
        @DisplayName("should return 404 when address not found")
        void shouldReturn404WhenAddressNotFound() throws Exception {
            mockUserResolution();
            doThrow(new ResourceNotFoundException("Address", "id", addressId))
                    .when(addressService).deleteAddress(internalUserId, addressId);

            mockMvc.perform(delete(ME_URL + "/{addressId}", addressId)
                            .with(jwtForUser())
                            .with(csrf()))
                    .andExpect(status().isNotFound());
        }
    }

    // ──────────────────────────────────────────────────────────────────
    // /api/v1/admin/users/{userId}/addresses — admin endpoint
    // ──────────────────────────────────────────────────────────────────

    @Nested
    @DisplayName("GET /api/v1/admin/users/{userId}/addresses")
    class AdminGetAddresses {

        @Test
        @DisplayName("should allow admin to view any user's addresses")
        void shouldAllowAdminToViewAddresses() throws Exception {
            when(userRepository.findByKeycloakId(keycloakId)).thenReturn(Optional.of(user));
            when(addressService.getUserAddresses(internalUserId)).thenReturn(List.of(addressDto));

            mockMvc.perform(get(ADMIN_URL, keycloakId)
                            .with(jwtForAdmin()))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.success", is(true)))
                    .andExpect(jsonPath("$.data", hasSize(1)));
        }

        @Test
        @DisplayName("should return 404 when user not found")
        void shouldReturn404WhenUserNotFound() throws Exception {
            UUID unknownId = UUID.randomUUID();
            when(userRepository.findByKeycloakId(unknownId)).thenReturn(Optional.empty());
            when(userRepository.findById(unknownId)).thenReturn(Optional.empty());

            mockMvc.perform(get(ADMIN_URL, unknownId)
                            .with(jwtForAdmin()))
                    .andExpect(status().isNotFound());
        }

        @Test
        @DisplayName("should return 403 when non-admin tries to access")
        void shouldReturn403ForNonAdmin() throws Exception {
            mockMvc.perform(get(ADMIN_URL, keycloakId)
                            .with(jwtForUser()))
                    .andExpect(status().isForbidden());
        }
    }
}
