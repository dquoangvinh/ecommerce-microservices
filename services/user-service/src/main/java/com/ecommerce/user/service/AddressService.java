package com.ecommerce.user.service;

import com.ecommerce.common.exception.BusinessException;
import com.ecommerce.common.exception.ResourceNotFoundException;
import com.ecommerce.user.mapper.UserMapper;
import com.ecommerce.user.model.dto.AddressDto;
import com.ecommerce.user.model.dto.CreateAddressRequest;
import com.ecommerce.user.model.dto.UpdateAddressRequest;
import com.ecommerce.user.model.entity.Address;
import com.ecommerce.user.model.entity.User;
import com.ecommerce.user.repository.AddressRepository;
import com.ecommerce.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

/**
 * Service for managing user addresses.
 * Supports multiple addresses per user with default address selection.
 * Includes Vietnam phone format validation.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class AddressService {

    private final AddressRepository addressRepository;
    private final UserRepository userRepository;
    private final UserMapper userMapper;

    /**
     * Vietnam phone number pattern.
     * Valid formats: starts with 0 or +84, followed by 9-10 digits.
     * Examples: 0912345678, +84912345678
     */
    private static final Pattern VIETNAM_PHONE_PATTERN = Pattern.compile("^(0|\\+84)[0-9]{9,10}$");

    /**
     * Get all addresses for a user.
     *
     * @param userId The user's UUID
     * @return List of address DTOs
     */
    @Transactional(readOnly = true)
    public List<AddressDto> getUserAddresses(UUID userId) {
        log.debug("Getting addresses for user: {}", userId);

        // Verify user exists
        verifyUserExists(userId);

        List<Address> addresses = addressRepository.findByUserId(userId);
        return addresses.stream()
                .map(userMapper::toAddressDto)
                .collect(Collectors.toList());
    }

    /**
     * Get a specific address by ID.
     *
     * @param userId The user's UUID
     * @param addressId The address UUID
     * @return Address DTO
     * @throws ResourceNotFoundException if address not found
     */
    @Transactional(readOnly = true)
    public AddressDto getAddressById(UUID userId, UUID addressId) {
        log.debug("Getting address {} for user {}", addressId, userId);
        Address address = addressRepository.findByIdAndUserId(addressId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Address", "id", addressId));
        return userMapper.toAddressDto(address);
    }

    /**
     * Get the default address for a user.
     *
     * @param userId The user's UUID
     * @return Default address DTO or null if no default set
     */
    @Transactional(readOnly = true)
    public AddressDto getDefaultAddress(UUID userId) {
        log.debug("Getting default address for user: {}", userId);
        return addressRepository.findDefaultByUserId(userId)
                .map(userMapper::toAddressDto)
                .orElse(null);
    }

    /**
     * Create a new address for a user.
     *
     * @param userId The user's UUID
     * @param request Address creation request
     * @return Created address DTO
     * @throws BusinessException if phone number format is invalid
     */
    @Transactional
    public AddressDto createAddress(UUID userId, CreateAddressRequest request) {
        log.debug("Creating address for user: {}", userId);

        // Validate phone format
        validatePhoneFormat(request.getPhone());

        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User", "id", userId));

        Address address = userMapper.toAddressEntity(request);
        address.setUser(user);

        // Ensure type is set (fallback to SHIPPING if null)
        if (address.getType() == null) {
            address.setType(Address.AddressType.SHIPPING);
        }

        // If this is the first address or marked as default, handle default flag
        List<Address> existingAddresses = addressRepository.findByUserId(userId);
        if (existingAddresses.isEmpty() || request.isDefault()) {
            // Clear existing default if setting new default
            if (!existingAddresses.isEmpty() && request.isDefault()) {
                addressRepository.clearDefaultForUser(userId);
            }
            address.setDefault(true);
        }

        Address saved = addressRepository.save(address);
        log.info("Created address {} for user {}", saved.getId(), userId);

        return userMapper.toAddressDto(saved);
    }

    /**
     * Update an existing address.
     *
     * @param userId The user's UUID
     * @param addressId The address UUID
     * @param request Updated address data
     * @return Updated address DTO
     * @throws ResourceNotFoundException if address not found
     * @throws BusinessException if phone number format is invalid
     */
    @Transactional
    public AddressDto updateAddress(UUID userId, UUID addressId, UpdateAddressRequest request) {
        log.debug("Updating address {} for user {}", addressId, userId);

        // Validate phone format if provided
        if (request.getPhone() != null) {
            validatePhoneFormat(request.getPhone());
        }

        Address address = addressRepository.findByIdAndUserId(addressId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Address", "id", addressId));

        // Handle default flag change before mapping
        boolean shouldSetAsDefault = request.getIsDefault() != null && request.getIsDefault() && !address.isDefault();

        // Use mapper to update non-null fields
        userMapper.updateAddressFromRequest(request, address);

        // Handle default flag change
        if (shouldSetAsDefault) {
            addressRepository.clearDefaultForUser(userId);
            address.setDefault(true);
        }

        Address saved = addressRepository.save(address);
        log.info("Updated address {} for user {}", saved.getId(), userId);

        return userMapper.toAddressDto(saved);
    }

    /**
     * Delete an address.
     *
     * @param userId The user's UUID
     * @param addressId The address UUID
     * @throws ResourceNotFoundException if address not found
     */
    @Transactional
    public void deleteAddress(UUID userId, UUID addressId) {
        log.debug("Deleting address {} for user {}", addressId, userId);

        Address address = addressRepository.findByIdAndUserId(addressId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Address", "id", addressId));

        List<Address> allAddresses = addressRepository.findByUserId(userId);

        // If this is the default address and there are other addresses, reassign default
        if (address.isDefault() && allAddresses.size() > 1) {
            Address newDefault = allAddresses.stream()
                    .filter(a -> !a.getId().equals(addressId))
                    .findFirst()
                    .orElse(null);
            if (newDefault != null) {
                newDefault.setDefault(true);
                addressRepository.save(newDefault);
            }
        }

        addressRepository.delete(address);
        log.info("Deleted address {} for user {}", addressId, userId);
    }

    /**
     * Set an address as the default.
     * Only one address can be default at a time.
     * Setting a new default will unset the previous default.
     *
     * @param userId The user's UUID
     * @param addressId The address UUID to set as default
     * @return Updated address DTO
     * @throws ResourceNotFoundException if address not found
     */
    @Transactional
    public AddressDto setDefaultAddress(UUID userId, UUID addressId) {
        log.debug("Setting address {} as default for user {}", addressId, userId);

        Address address = addressRepository.findByIdAndUserId(addressId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Address", "id", addressId));

        if (!address.isDefault()) {
            // Clear existing default
            addressRepository.clearDefaultForUser(userId);

            // Set new default
            address.setDefault(true);
            address = addressRepository.save(address);
            log.info("Set address {} as default for user {}", addressId, userId);
        }

        return userMapper.toAddressDto(address);
    }

    /**
     * Count addresses for a user.
     *
     * @param userId The user's UUID
     * @return Number of addresses
     */
    @Transactional(readOnly = true)
    public long countUserAddresses(UUID userId) {
        return addressRepository.findByUserId(userId).size();
    }

    /**
     * Validate phone number format for Vietnam.
     * Valid formats: starts with 0 or +84, followed by 9-10 digits.
     *
     * @param phone The phone number to validate
     * @throws BusinessException if format is invalid
     */
    private void validatePhoneFormat(String phone) {
        if (phone != null && !VIETNAM_PHONE_PATTERN.matcher(phone).matches()) {
            throw new BusinessException(
                    "INVALID_PHONE_FORMAT",
                    "Phone number must be in Vietnam format (starts with 0 or +84)",
                    HttpStatus.BAD_REQUEST
            );
        }
    }

    /**
     * Verify that a user exists.
     *
     * @param userId The user's UUID
     * @throws ResourceNotFoundException if user not found
     */
    private void verifyUserExists(UUID userId) {
        if (!userRepository.existsById(userId)) {
            throw new ResourceNotFoundException("User", "id", userId);
        }
    }
}
