package com.ecommerce.inventory.service;

import com.ecommerce.common.exception.BusinessException;
import com.ecommerce.common.exception.ResourceNotFoundException;
import com.ecommerce.inventory.mapper.InventoryMapper;
import com.ecommerce.inventory.model.dto.WarehouseDto;
import com.ecommerce.inventory.model.entity.Warehouse;
import com.ecommerce.inventory.repository.WarehouseRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class WarehouseService {

    private final WarehouseRepository warehouseRepository;
    private final InventoryMapper inventoryMapper;

    @Transactional
    public WarehouseDto createWarehouse(WarehouseDto request) {
        log.info("Creating warehouse: {}", request.getName());

        if (warehouseRepository.existsByCode(request.getCode())) {
            throw new BusinessException("Warehouse with code '" + request.getCode() + "' already exists");
        }

        Warehouse warehouse = inventoryMapper.toEntity(request);

        // If this is set as primary, unset any existing primary
        if (request.isPrimary()) {
            warehouseRepository.findByPrimaryTrue().ifPresent(existing -> {
                existing.setPrimary(false);
                warehouseRepository.save(existing);
            });
        }

        Warehouse savedWarehouse = warehouseRepository.save(warehouse);
        log.info("Warehouse created with id: {}", savedWarehouse.getId());

        return inventoryMapper.toDto(savedWarehouse);
    }

    @Transactional
    public WarehouseDto updateWarehouse(UUID id, WarehouseDto request) {
        log.info("Updating warehouse: {}", id);

        Warehouse warehouse = warehouseRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Warehouse", "id", id));

        if (request.getName() != null) {
            warehouse.setName(request.getName());
        }
        if (request.getCode() != null && !request.getCode().equals(warehouse.getCode())) {
            if (warehouseRepository.existsByCode(request.getCode())) {
                throw new BusinessException("Warehouse with code '" + request.getCode() + "' already exists");
            }
            warehouse.setCode(request.getCode());
        }
        if (request.getAddress() != null) {
            warehouse.setAddress(request.getAddress());
        }
        if (request.getCity() != null) {
            warehouse.setCity(request.getCity());
        }
        if (request.getState() != null) {
            warehouse.setState(request.getState());
        }
        if (request.getCountry() != null) {
            warehouse.setCountry(request.getCountry());
        }
        if (request.getPostalCode() != null) {
            warehouse.setPostalCode(request.getPostalCode());
        }
        if (request.getLatitude() != null) {
            warehouse.setLatitude(request.getLatitude());
        }
        if (request.getLongitude() != null) {
            warehouse.setLongitude(request.getLongitude());
        }
        if (request.getContactPhone() != null) {
            warehouse.setContactPhone(request.getContactPhone());
        }
        if (request.getContactEmail() != null) {
            warehouse.setContactEmail(request.getContactEmail());
        }
        warehouse.setActive(request.isActive());
        if (request.getPriority() != null) {
            warehouse.setPriority(request.getPriority());
        }

        // Handle primary flag
        if (request.isPrimary() && !warehouse.isPrimary()) {
            warehouseRepository.findByPrimaryTrue().ifPresent(existing -> {
                existing.setPrimary(false);
                warehouseRepository.save(existing);
            });
            warehouse.setPrimary(true);
        }

        Warehouse updatedWarehouse = warehouseRepository.save(warehouse);
        log.info("Warehouse updated: {}", id);

        return inventoryMapper.toDto(updatedWarehouse);
    }

    @Transactional(readOnly = true)
    public WarehouseDto getWarehouseById(UUID id) {
        Warehouse warehouse = warehouseRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Warehouse", "id", id));
        return inventoryMapper.toDto(warehouse);
    }

    @Transactional(readOnly = true)
    public WarehouseDto getWarehouseByCode(String code) {
        Warehouse warehouse = warehouseRepository.findByCode(code)
                .orElseThrow(() -> new ResourceNotFoundException("Warehouse", "code", code));
        return inventoryMapper.toDto(warehouse);
    }

    @Transactional(readOnly = true)
    public List<WarehouseDto> getAllWarehouses() {
        return inventoryMapper.toWarehouseDtoList(warehouseRepository.findAll());
    }

    @Transactional(readOnly = true)
    public List<WarehouseDto> getActiveWarehouses() {
        return inventoryMapper.toWarehouseDtoList(warehouseRepository.findByActiveTrueOrderByPriorityAsc());
    }

    @Transactional
    public void deleteWarehouse(UUID id) {
        log.info("Deleting warehouse: {}", id);

        Warehouse warehouse = warehouseRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Warehouse", "id", id));

        if (!warehouse.getInventoryItems().isEmpty()) {
            throw new BusinessException("Cannot delete warehouse with inventory items. Transfer or remove items first.");
        }

        warehouseRepository.delete(warehouse);
        log.info("Warehouse deleted: {}", id);
    }

}
