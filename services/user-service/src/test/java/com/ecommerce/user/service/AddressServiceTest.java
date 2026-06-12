package com.ecommerce.user.service;

import com.ecommerce.common.exception.BusinessException;
import com.ecommerce.common.exception.ResourceNotFoundException;
import com.ecommerce.common.test.BaseUnitTest;
import com.ecommerce.user.mapper.UserMapper;
import com.ecommerce.user.model.dto.AddressDto;
import com.ecommerce.user.model.dto.CreateAddressRequest;
import com.ecommerce.user.model.dto.UpdateAddressRequest;
import com.ecommerce.user.model.entity.Address;
import com.ecommerce.user.model.entity.User;
import com.ecommerce.user.repository.AddressRepository;
import com.ecommerce.user.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.mockito.Captor;
import org.mockito.InjectMocks;
import org.mockito.Mock;

import java.util.Collections;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@DisplayName("AddressService Unit Tests")
class AddressServiceTest extends BaseUnitTest {

    @Mock
    private AddressRepository addressRepository;

    @Mock
    private UserRepository userRepository;

    @Mock
    private UserMapper userMapper;

    @InjectMocks
    private AddressService addressService;

    @Captor
    private ArgumentCaptor<Address> addressCaptor;

    private UUID userId;
    private UUID addressId;
    private User user;
    private Address address;
    private AddressDto addressDto;
    private CreateAddressRequest createRequest;
    private UpdateAddressRequest updateRequest;

    @BeforeEach
    void setUp() {
        userId = UUID.randomUUID();
        addressId = UUID.randomUUID();

        user = User.builder()
                .username("testuser")
                .email("test@example.com")
                .password("encoded_password")
                .firstName("John")
                .lastName("Doe")
                .status(User.UserStatus.ACTIVE)
                .build();
        user.setId(userId);

        address = Address.builder()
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
                .isDefault(false)
                .build();
        address.setId(addressId);
        address.setUser(user);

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
                .isDefault(false)
                .build();

        createRequest = CreateAddressRequest.builder()
                .fullName("John Doe")
                .phone("0912345678")
                .addressLine1("123 Main St")
                .addressLine2("Apt 4")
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

    @Nested
    @DisplayName("getUserAddresses")
    class GetUserAddresses {

        @Test
        @DisplayName("should return list of addresses for user")
        void shouldReturnAddressesForUser() {
            // Given
            when(userRepository.existsById(userId)).thenReturn(true);
            when(addressRepository.findByUserId(userId)).thenReturn(List.of(address));
            when(userMapper.toAddressDto(address)).thenReturn(addressDto);

            // When
            List<AddressDto> result = addressService.getUserAddresses(userId);

            // Then
            assertThat(result).hasSize(1);
            assertThat(result.get(0).getFullName()).isEqualTo("John Doe");
            verify(addressRepository).findByUserId(userId);
        }

        @Test
        @DisplayName("should return empty list when user has no addresses")
        void shouldReturnEmptyListWhenNoAddresses() {
            // Given
            when(userRepository.existsById(userId)).thenReturn(true);
            when(addressRepository.findByUserId(userId)).thenReturn(Collections.emptyList());

            // When
            List<AddressDto> result = addressService.getUserAddresses(userId);

            // Then
            assertThat(result).isEmpty();
        }

        @Test
        @DisplayName("should throw ResourceNotFoundException when user not found")
        void shouldThrowExceptionWhenUserNotFound() {
            // Given
            when(userRepository.existsById(userId)).thenReturn(false);

            // When/Then
            assertThatThrownBy(() -> addressService.getUserAddresses(userId))
                    .isInstanceOf(ResourceNotFoundException.class)
                    .hasMessageContaining("User");
        }
    }

    @Nested
    @DisplayName("getAddressById")
    class GetAddressById {

        @Test
        @DisplayName("should return address when found")
        void shouldReturnAddressWhenFound() {
            // Given
            when(addressRepository.findByIdAndUserId(addressId, userId)).thenReturn(Optional.of(address));
            when(userMapper.toAddressDto(address)).thenReturn(addressDto);

            // When
            AddressDto result = addressService.getAddressById(userId, addressId);

            // Then
            assertThat(result).isNotNull();
            assertThat(result.getId()).isEqualTo(addressId);
            assertThat(result.getFullName()).isEqualTo("John Doe");
        }

        @Test
        @DisplayName("should throw ResourceNotFoundException when address not found")
        void shouldThrowExceptionWhenAddressNotFound() {
            // Given
            when(addressRepository.findByIdAndUserId(addressId, userId)).thenReturn(Optional.empty());

            // When/Then
            assertThatThrownBy(() -> addressService.getAddressById(userId, addressId))
                    .isInstanceOf(ResourceNotFoundException.class)
                    .hasMessageContaining("Address");
        }
    }

    @Nested
    @DisplayName("createAddress")
    class CreateAddress {

        @Test
        @DisplayName("should create address successfully with valid data")
        void shouldCreateAddressSuccessfully() {
            // Given
            when(userRepository.findById(userId)).thenReturn(Optional.of(user));
            when(userMapper.toAddressEntity(createRequest)).thenReturn(address);
            when(addressRepository.findByUserId(userId)).thenReturn(Collections.emptyList());
            when(addressRepository.save(any(Address.class))).thenReturn(address);
            when(userMapper.toAddressDto(address)).thenReturn(addressDto);

            // When
            AddressDto result = addressService.createAddress(userId, createRequest);

            // Then
            assertThat(result).isNotNull();
            verify(addressRepository).save(addressCaptor.capture());
            Address savedAddress = addressCaptor.getValue();
            assertThat(savedAddress.isDefault()).isTrue(); // First address is default
        }

        @Test
        @DisplayName("should set first address as default automatically")
        void shouldSetFirstAddressAsDefault() {
            // Given
            when(userRepository.findById(userId)).thenReturn(Optional.of(user));
            when(userMapper.toAddressEntity(createRequest)).thenReturn(address);
            when(addressRepository.findByUserId(userId)).thenReturn(Collections.emptyList());
            when(addressRepository.save(any(Address.class))).thenReturn(address);
            when(userMapper.toAddressDto(address)).thenReturn(addressDto);

            // When
            addressService.createAddress(userId, createRequest);

            // Then
            verify(addressRepository).save(addressCaptor.capture());
            assertThat(addressCaptor.getValue().isDefault()).isTrue();
        }

        @Test
        @DisplayName("should clear previous default when new address is marked as default")
        void shouldClearPreviousDefaultWhenNewIsDefault() {
            // Given
            createRequest.setDefault(true);
            Address existingAddress = Address.builder()
                    .fullName("Existing")
                    .phone("0912345678")
                    .isDefault(true)
                    .build();
            existingAddress.setId(UUID.randomUUID());

            when(userRepository.findById(userId)).thenReturn(Optional.of(user));
            when(userMapper.toAddressEntity(createRequest)).thenReturn(address);
            when(addressRepository.findByUserId(userId)).thenReturn(List.of(existingAddress));
            when(addressRepository.save(any(Address.class))).thenReturn(address);
            when(userMapper.toAddressDto(address)).thenReturn(addressDto);

            // When
            addressService.createAddress(userId, createRequest);

            // Then
            verify(addressRepository).clearDefaultForUser(userId);
            verify(addressRepository).save(addressCaptor.capture());
            assertThat(addressCaptor.getValue().isDefault()).isTrue();
        }

        @Test
        @DisplayName("should throw BusinessException for invalid phone format")
        void shouldThrowExceptionForInvalidPhoneFormat() {
            // Given
            createRequest.setPhone("12345"); // Invalid format

            // When/Then
            assertThatThrownBy(() -> addressService.createAddress(userId, createRequest))
                    .isInstanceOf(BusinessException.class)
                    .hasMessageContaining("Vietnam format");

            verify(addressRepository, never()).save(any());
        }

        @Test
        @DisplayName("should accept phone starting with 0")
        void shouldAcceptPhoneStartingWithZero() {
            // Given
            createRequest.setPhone("0912345678");
            when(userRepository.findById(userId)).thenReturn(Optional.of(user));
            when(userMapper.toAddressEntity(createRequest)).thenReturn(address);
            when(addressRepository.findByUserId(userId)).thenReturn(Collections.emptyList());
            when(addressRepository.save(any(Address.class))).thenReturn(address);
            when(userMapper.toAddressDto(address)).thenReturn(addressDto);

            // When
            AddressDto result = addressService.createAddress(userId, createRequest);

            // Then
            assertThat(result).isNotNull();
            verify(addressRepository).save(any(Address.class));
        }

        @Test
        @DisplayName("should accept phone starting with +84")
        void shouldAcceptPhoneStartingWithPlus84() {
            // Given
            createRequest.setPhone("+84912345678");
            when(userRepository.findById(userId)).thenReturn(Optional.of(user));
            when(userMapper.toAddressEntity(createRequest)).thenReturn(address);
            when(addressRepository.findByUserId(userId)).thenReturn(Collections.emptyList());
            when(addressRepository.save(any(Address.class))).thenReturn(address);
            when(userMapper.toAddressDto(address)).thenReturn(addressDto);

            // When
            AddressDto result = addressService.createAddress(userId, createRequest);

            // Then
            assertThat(result).isNotNull();
            verify(addressRepository).save(any(Address.class));
        }

        @Test
        @DisplayName("should throw ResourceNotFoundException when user not found")
        void shouldThrowExceptionWhenUserNotFound() {
            // Given
            when(userRepository.findById(userId)).thenReturn(Optional.empty());

            // When/Then
            assertThatThrownBy(() -> addressService.createAddress(userId, createRequest))
                    .isInstanceOf(ResourceNotFoundException.class)
                    .hasMessageContaining("User");
        }
    }

    @Nested
    @DisplayName("updateAddress")
    class UpdateAddress {

        @Test
        @DisplayName("should update address successfully")
        void shouldUpdateAddressSuccessfully() {
            // Given
            when(addressRepository.findByIdAndUserId(addressId, userId)).thenReturn(Optional.of(address));
            when(addressRepository.save(any(Address.class))).thenReturn(address);
            when(userMapper.toAddressDto(address)).thenReturn(addressDto);

            // When
            AddressDto result = addressService.updateAddress(userId, addressId, updateRequest);

            // Then
            assertThat(result).isNotNull();
            verify(userMapper).updateAddressFromRequest(updateRequest, address);
            verify(addressRepository).save(address);
        }

        @Test
        @DisplayName("should clear previous default when setting new default")
        void shouldClearPreviousDefaultWhenSettingNewDefault() {
            // Given
            updateRequest.setIsDefault(true);
            address.setDefault(false);

            when(addressRepository.findByIdAndUserId(addressId, userId)).thenReturn(Optional.of(address));
            when(addressRepository.save(any(Address.class))).thenReturn(address);
            when(userMapper.toAddressDto(address)).thenReturn(addressDto);

            // When
            addressService.updateAddress(userId, addressId, updateRequest);

            // Then
            verify(addressRepository).clearDefaultForUser(userId);
            verify(addressRepository).save(addressCaptor.capture());
            assertThat(addressCaptor.getValue().isDefault()).isTrue();
        }

        @Test
        @DisplayName("should throw BusinessException for invalid phone format on update")
        void shouldThrowExceptionForInvalidPhoneFormatOnUpdate() {
            // Given
            updateRequest.setPhone("invalid");

            // When/Then
            assertThatThrownBy(() -> addressService.updateAddress(userId, addressId, updateRequest))
                    .isInstanceOf(BusinessException.class)
                    .hasMessageContaining("Vietnam format");

            verify(addressRepository, never()).save(any());
        }

        @Test
        @DisplayName("should throw ResourceNotFoundException when address not found")
        void shouldThrowExceptionWhenAddressNotFound() {
            // Given
            when(addressRepository.findByIdAndUserId(addressId, userId)).thenReturn(Optional.empty());

            // When/Then
            assertThatThrownBy(() -> addressService.updateAddress(userId, addressId, updateRequest))
                    .isInstanceOf(ResourceNotFoundException.class)
                    .hasMessageContaining("Address");
        }
    }

    @Nested
    @DisplayName("deleteAddress")
    class DeleteAddress {

        @Test
        @DisplayName("should delete address successfully")
        void shouldDeleteAddressSuccessfully() {
            // Given
            when(addressRepository.findByIdAndUserId(addressId, userId)).thenReturn(Optional.of(address));
            when(addressRepository.findByUserId(userId)).thenReturn(List.of(address));

            // When
            addressService.deleteAddress(userId, addressId);

            // Then
            verify(addressRepository).delete(address);
        }

        @Test
        @DisplayName("should reassign default when deleting default address with other addresses")
        void shouldReassignDefaultWhenDeletingDefault() {
            // Given
            address.setDefault(true);
            Address otherAddress = Address.builder()
                    .fullName("Other")
                    .phone("0912345678")
                    .isDefault(false)
                    .build();
            otherAddress.setId(UUID.randomUUID());

            when(addressRepository.findByIdAndUserId(addressId, userId)).thenReturn(Optional.of(address));
            when(addressRepository.findByUserId(userId)).thenReturn(List.of(address, otherAddress));
            when(addressRepository.save(otherAddress)).thenReturn(otherAddress);

            // When
            addressService.deleteAddress(userId, addressId);

            // Then
            verify(addressRepository).save(addressCaptor.capture());
            assertThat(addressCaptor.getValue().isDefault()).isTrue();
            verify(addressRepository).delete(address);
        }

        @Test
        @DisplayName("should throw ResourceNotFoundException when address not found")
        void shouldThrowExceptionWhenAddressNotFound() {
            // Given
            when(addressRepository.findByIdAndUserId(addressId, userId)).thenReturn(Optional.empty());

            // When/Then
            assertThatThrownBy(() -> addressService.deleteAddress(userId, addressId))
                    .isInstanceOf(ResourceNotFoundException.class)
                    .hasMessageContaining("Address");

            verify(addressRepository, never()).delete(any());
        }
    }

    @Nested
    @DisplayName("setDefaultAddress")
    class SetDefaultAddress {

        @Test
        @DisplayName("should set address as default successfully")
        void shouldSetDefaultSuccessfully() {
            // Given
            address.setDefault(false);
            when(addressRepository.findByIdAndUserId(addressId, userId)).thenReturn(Optional.of(address));
            when(addressRepository.save(address)).thenReturn(address);
            when(userMapper.toAddressDto(address)).thenReturn(addressDto);

            // When
            AddressDto result = addressService.setDefaultAddress(userId, addressId);

            // Then
            assertThat(result).isNotNull();
            verify(addressRepository).clearDefaultForUser(userId);
            verify(addressRepository).save(addressCaptor.capture());
            assertThat(addressCaptor.getValue().isDefault()).isTrue();
        }

        @Test
        @DisplayName("should not change if already default")
        void shouldNotChangeIfAlreadyDefault() {
            // Given
            address.setDefault(true);
            when(addressRepository.findByIdAndUserId(addressId, userId)).thenReturn(Optional.of(address));
            when(userMapper.toAddressDto(address)).thenReturn(addressDto);

            // When
            AddressDto result = addressService.setDefaultAddress(userId, addressId);

            // Then
            assertThat(result).isNotNull();
            verify(addressRepository, never()).clearDefaultForUser(any());
            verify(addressRepository, never()).save(any());
        }

        @Test
        @DisplayName("should throw ResourceNotFoundException when address not found")
        void shouldThrowExceptionWhenAddressNotFound() {
            // Given
            when(addressRepository.findByIdAndUserId(addressId, userId)).thenReturn(Optional.empty());

            // When/Then
            assertThatThrownBy(() -> addressService.setDefaultAddress(userId, addressId))
                    .isInstanceOf(ResourceNotFoundException.class)
                    .hasMessageContaining("Address");
        }
    }

    @Nested
    @DisplayName("getDefaultAddress")
    class GetDefaultAddress {

        @Test
        @DisplayName("should return default address when exists")
        void shouldReturnDefaultAddressWhenExists() {
            // Given
            address.setDefault(true);
            when(addressRepository.findDefaultByUserId(userId)).thenReturn(Optional.of(address));
            when(userMapper.toAddressDto(address)).thenReturn(addressDto);

            // When
            AddressDto result = addressService.getDefaultAddress(userId);

            // Then
            assertThat(result).isNotNull();
            assertThat(result.getId()).isEqualTo(addressId);
        }

        @Test
        @DisplayName("should return null when no default address")
        void shouldReturnNullWhenNoDefault() {
            // Given
            when(addressRepository.findDefaultByUserId(userId)).thenReturn(Optional.empty());

            // When
            AddressDto result = addressService.getDefaultAddress(userId);

            // Then
            assertThat(result).isNull();
        }
    }

    @Nested
    @DisplayName("countUserAddresses")
    class CountUserAddresses {

        @Test
        @DisplayName("should return correct count")
        void shouldReturnCorrectCount() {
            // Given
            Address address2 = Address.builder().fullName("Address 2").build();
            address2.setId(UUID.randomUUID());
            when(addressRepository.findByUserId(userId)).thenReturn(List.of(address, address2));

            // When
            long count = addressService.countUserAddresses(userId);

            // Then
            assertThat(count).isEqualTo(2);
        }

        @Test
        @DisplayName("should return zero when no addresses")
        void shouldReturnZeroWhenNoAddresses() {
            // Given
            when(addressRepository.findByUserId(userId)).thenReturn(Collections.emptyList());

            // When
            long count = addressService.countUserAddresses(userId);

            // Then
            assertThat(count).isZero();
        }
    }

    @Nested
    @DisplayName("Phone Validation")
    class PhoneValidation {

        @Test
        @DisplayName("should reject phone without 0 or +84 prefix")
        void shouldRejectPhoneWithoutValidPrefix() {
            // Given
            createRequest.setPhone("1234567890");

            // When/Then
            assertThatThrownBy(() -> addressService.createAddress(userId, createRequest))
                    .isInstanceOf(BusinessException.class)
                    .hasMessageContaining("Vietnam format");
        }

        @Test
        @DisplayName("should reject phone with too few digits")
        void shouldRejectPhoneWithTooFewDigits() {
            // Given
            createRequest.setPhone("091234567"); // 8 digits after 0

            // When/Then
            assertThatThrownBy(() -> addressService.createAddress(userId, createRequest))
                    .isInstanceOf(BusinessException.class)
                    .hasMessageContaining("Vietnam format");
        }

        @Test
        @DisplayName("should reject phone with too many digits")
        void shouldRejectPhoneWithTooManyDigits() {
            // Given
            createRequest.setPhone("091234567890"); // 11 digits after 0

            // When/Then
            assertThatThrownBy(() -> addressService.createAddress(userId, createRequest))
                    .isInstanceOf(BusinessException.class)
                    .hasMessageContaining("Vietnam format");
        }

        @Test
        @DisplayName("should reject phone with letters")
        void shouldRejectPhoneWithLetters() {
            // Given
            createRequest.setPhone("091234abcd");

            // When/Then
            assertThatThrownBy(() -> addressService.createAddress(userId, createRequest))
                    .isInstanceOf(BusinessException.class)
                    .hasMessageContaining("Vietnam format");
        }

        @Test
        @DisplayName("should accept 10 digit phone starting with 0")
        void shouldAccept10DigitPhoneStartingWithZero() {
            // Given
            createRequest.setPhone("0912345678");
            when(userRepository.findById(userId)).thenReturn(Optional.of(user));
            when(userMapper.toAddressEntity(createRequest)).thenReturn(address);
            when(addressRepository.findByUserId(userId)).thenReturn(Collections.emptyList());
            when(addressRepository.save(any(Address.class))).thenReturn(address);
            when(userMapper.toAddressDto(address)).thenReturn(addressDto);

            // When
            AddressDto result = addressService.createAddress(userId, createRequest);

            // Then
            assertThat(result).isNotNull();
        }

        @Test
        @DisplayName("should accept 11 digit phone starting with 0")
        void shouldAccept11DigitPhoneStartingWithZero() {
            // Given
            createRequest.setPhone("09123456789");
            when(userRepository.findById(userId)).thenReturn(Optional.of(user));
            when(userMapper.toAddressEntity(createRequest)).thenReturn(address);
            when(addressRepository.findByUserId(userId)).thenReturn(Collections.emptyList());
            when(addressRepository.save(any(Address.class))).thenReturn(address);
            when(userMapper.toAddressDto(address)).thenReturn(addressDto);

            // When
            AddressDto result = addressService.createAddress(userId, createRequest);

            // Then
            assertThat(result).isNotNull();
        }

        @Test
        @DisplayName("should accept phone starting with +84")
        void shouldAcceptPhoneWithPlus84() {
            // Given
            createRequest.setPhone("+84912345678");
            when(userRepository.findById(userId)).thenReturn(Optional.of(user));
            when(userMapper.toAddressEntity(createRequest)).thenReturn(address);
            when(addressRepository.findByUserId(userId)).thenReturn(Collections.emptyList());
            when(addressRepository.save(any(Address.class))).thenReturn(address);
            when(userMapper.toAddressDto(address)).thenReturn(addressDto);

            // When
            AddressDto result = addressService.createAddress(userId, createRequest);

            // Then
            assertThat(result).isNotNull();
        }
    }
}
