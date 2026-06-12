package com.ecommerce.inventory.service;

import com.ecommerce.common.exception.BusinessException;
import com.ecommerce.common.exception.ResourceNotFoundException;
import com.ecommerce.event.dto.InventoryReleasedEvent;
import com.ecommerce.event.dto.InventoryReservedEvent;
import com.ecommerce.event.dto.LowStockEvent;
import com.ecommerce.event.dto.saga.InventoryReleaseResponse;
import com.ecommerce.event.dto.saga.InventoryReservationResponse;
import com.ecommerce.event.base.EventTopics;
import com.ecommerce.event.config.EventMetadataBuilder;
import com.ecommerce.event.outbox.OutboxEventPublisher;
import com.ecommerce.inventory.mapper.InventoryMapper;
import com.ecommerce.inventory.model.dto.*;
import com.ecommerce.inventory.model.entity.*;
import com.ecommerce.inventory.repository.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class InventoryService {

    private final InventoryItemRepository inventoryItemRepository;
    private final WarehouseRepository warehouseRepository;
    private final StockReservationRepository reservationRepository;
    private final StockMovementRepository movementRepository;
    private final InventoryMapper inventoryMapper;
    private final OutboxEventPublisher outboxEventPublisher;

    @Transactional
    public InventoryItemDto createInventory(CreateInventoryRequest request) {
        log.info("Creating inventory for product: {}", request.getProductId());

        // Check if inventory already exists for this product-warehouse combination
        if (inventoryItemRepository.findByProductIdAndWarehouseId(
                request.getProductId(), request.getWarehouseId()).isPresent()) {
            throw new BusinessException("Inventory already exists for this product in the specified warehouse");
        }

        // Verify warehouse exists
        if (!warehouseRepository.existsById(request.getWarehouseId())) {
            throw new ResourceNotFoundException("Warehouse", "id", request.getWarehouseId());
        }

        InventoryItem item = inventoryMapper.toEntity(request);
        item.updateStatus();

        InventoryItem savedItem = inventoryItemRepository.save(item);

        // Record initial stock movement
        recordMovement(savedItem, StockMovement.MovementType.STOCK_IN,
                request.getInitialQuantity(), 0, request.getInitialQuantity(),
                null, "INITIAL", "Initial stock");

        log.info("Inventory created with id: {}", savedItem.getId());
        return inventoryMapper.toDto(savedItem);
    }

    @Transactional(readOnly = true)
    public InventoryItemDto getInventoryById(UUID id) {
        InventoryItem item = inventoryItemRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("InventoryItem", "id", id));
        return inventoryMapper.toDto(item);
    }

    @Transactional(readOnly = true)
    public List<InventoryItemDto> getInventoryByProductId(UUID productId) {
        List<InventoryItem> items = inventoryItemRepository.findByProductId(productId);
        return inventoryMapper.toInventoryItemDtoList(items);
    }

    @Transactional(readOnly = true)
    public StockAvailabilityResponse checkStockAvailability(UUID productId) {
        List<InventoryItem> items = inventoryItemRepository.findByProductId(productId);

        if (items.isEmpty()) {
            return StockAvailabilityResponse.builder()
                    .productId(productId)
                    .totalAvailable(0)
                    .totalReserved(0)
                    .totalOnHand(0)
                    .status(InventoryItem.InventoryStatus.OUT_OF_STOCK)
                    .inStock(false)
                    .warehouseStocks(List.of())
                    .build();
        }

        int totalAvailable = 0;
        int totalReserved = 0;
        int totalOnHand = 0;
        String sku = null;
        List<StockAvailabilityResponse.WarehouseStock> warehouseStocks = new ArrayList<>();

        for (InventoryItem item : items) {
            totalAvailable += item.getQuantityAvailable();
            totalReserved += item.getQuantityReserved();
            totalOnHand += item.getQuantityOnHand();
            if (sku == null) {
                sku = item.getSku();
            }

            Warehouse warehouse = warehouseRepository.findById(item.getWarehouseId()).orElse(null);
            warehouseStocks.add(StockAvailabilityResponse.WarehouseStock.builder()
                    .warehouseId(item.getWarehouseId())
                    .warehouseName(warehouse != null ? warehouse.getName() : null)
                    .quantityAvailable(item.getQuantityAvailable())
                    .quantityReserved(item.getQuantityReserved())
                    .status(item.getStatus())
                    .build());
        }

        InventoryItem.InventoryStatus overallStatus = totalAvailable <= 0
                ? InventoryItem.InventoryStatus.OUT_OF_STOCK
                : items.stream().anyMatch(i -> i.getStatus() == InventoryItem.InventoryStatus.LOW_STOCK)
                ? InventoryItem.InventoryStatus.LOW_STOCK
                : InventoryItem.InventoryStatus.IN_STOCK;

        return StockAvailabilityResponse.builder()
                .productId(productId)
                .sku(sku)
                .totalAvailable(totalAvailable)
                .totalReserved(totalReserved)
                .totalOnHand(totalOnHand)
                .status(overallStatus)
                .inStock(totalAvailable > 0)
                .warehouseStocks(warehouseStocks)
                .build();
    }

    @Transactional(readOnly = true)
    public BatchStockAvailabilityResponse checkBatchStockAvailability(List<UUID> productIds) {
        List<InventoryItem> allItems = inventoryItemRepository.findByProductIdIn(productIds);
        Map<UUID, List<InventoryItem>> itemsByProduct = allItems.stream()
                .collect(Collectors.groupingBy(InventoryItem::getProductId));

        Map<UUID, StockAvailabilityResponse> availabilities = new LinkedHashMap<>();

        for (UUID productId : productIds) {
            List<InventoryItem> items = itemsByProduct.getOrDefault(productId, List.of());

            if (items.isEmpty()) {
                availabilities.put(productId, StockAvailabilityResponse.builder()
                        .productId(productId)
                        .totalAvailable(0)
                        .totalReserved(0)
                        .totalOnHand(0)
                        .status(InventoryItem.InventoryStatus.OUT_OF_STOCK)
                        .inStock(false)
                        .warehouseStocks(List.of())
                        .build());
                continue;
            }

            int totalAvailable = 0;
            int totalReserved = 0;
            int totalOnHand = 0;
            String sku = null;
            List<StockAvailabilityResponse.WarehouseStock> warehouseStocks = new ArrayList<>();

            for (InventoryItem item : items) {
                totalAvailable += item.getQuantityAvailable();
                totalReserved += item.getQuantityReserved();
                totalOnHand += item.getQuantityOnHand();
                if (sku == null) {
                    sku = item.getSku();
                }

                Warehouse warehouse = warehouseRepository.findById(item.getWarehouseId()).orElse(null);
                warehouseStocks.add(StockAvailabilityResponse.WarehouseStock.builder()
                        .warehouseId(item.getWarehouseId())
                        .warehouseName(warehouse != null ? warehouse.getName() : null)
                        .quantityAvailable(item.getQuantityAvailable())
                        .quantityReserved(item.getQuantityReserved())
                        .status(item.getStatus())
                        .build());
            }

            InventoryItem.InventoryStatus overallStatus = totalAvailable <= 0
                    ? InventoryItem.InventoryStatus.OUT_OF_STOCK
                    : items.stream().anyMatch(i -> i.getStatus() == InventoryItem.InventoryStatus.LOW_STOCK)
                    ? InventoryItem.InventoryStatus.LOW_STOCK
                    : InventoryItem.InventoryStatus.IN_STOCK;

            availabilities.put(productId, StockAvailabilityResponse.builder()
                    .productId(productId)
                    .sku(sku)
                    .totalAvailable(totalAvailable)
                    .totalReserved(totalReserved)
                    .totalOnHand(totalOnHand)
                    .status(overallStatus)
                    .inStock(totalAvailable > 0)
                    .warehouseStocks(warehouseStocks)
                    .build());
        }

        return BatchStockAvailabilityResponse.builder()
                .availabilities(availabilities)
                .build();
    }

    @Transactional
    public StockReservationDto reserveStock(ReserveStockRequest request) {
        log.info("Reserving {} units of product {} for order {}",
                request.getQuantity(), request.getProductId(), request.getOrderId());

        InventoryItem item;
        if (request.getWarehouseId() != null) {
            item = inventoryItemRepository.findByProductIdAndWarehouseIdWithLock(
                            request.getProductId(), request.getWarehouseId())
                    .orElseThrow(() -> new ResourceNotFoundException("InventoryItem",
                            "productId/warehouseId", request.getProductId() + "/" + request.getWarehouseId()));
        } else {
            // Find first available warehouse with sufficient stock
            List<InventoryItem> availableItems = inventoryItemRepository.findAvailableInventoryForProduct(
                    request.getProductId(), request.getQuantity());
            if (availableItems.isEmpty()) {
                throw new BusinessException("Insufficient stock available for product: " + request.getProductId());
            }
            item = inventoryItemRepository.findByIdWithLock(availableItems.get(0).getId())
                    .orElseThrow(() -> new ResourceNotFoundException("InventoryItem", "id", availableItems.get(0).getId()));
        }

        if (!item.canReserve(request.getQuantity())) {
            throw new BusinessException("Insufficient stock. Available: " + item.getQuantityAvailable()
                    + ", Requested: " + request.getQuantity());
        }

        // Create reservation
        StockReservation reservation = StockReservation.builder()
                .inventoryItem(item)
                .orderId(request.getOrderId())
                .quantity(request.getQuantity())
                .status(StockReservation.ReservationStatus.PENDING)
                .expiresAt(Instant.now().plus(request.getExpirationMinutes(), ChronoUnit.MINUTES))
                .build();

        // Update inventory
        int quantityBefore = item.getQuantityAvailable();
        item.reserve(request.getQuantity());
        inventoryItemRepository.save(item);
        StockReservation savedReservation = reservationRepository.save(reservation);

        // Record movement
        recordMovement(item, StockMovement.MovementType.RESERVED, request.getQuantity(),
                quantityBefore, item.getQuantityAvailable(),
                request.getOrderId(), "ORDER", "Stock reserved for order");

        // Check low stock
        checkAndNotifyLowStock(item);

        // Publish event
        InventoryReservedEvent event = InventoryReservedEvent.builder()
                .metadata(EventMetadataBuilder.build("InventoryReservedEvent", "inventory-service"))
                .reservationId(savedReservation.getId().toString())
                .productId(item.getProductId().toString())
                .orderId(request.getOrderId().toString())
                .warehouseId(item.getWarehouseId().toString())
                .quantity(request.getQuantity())
                .expiresAt(savedReservation.getExpiresAt())
                .build();
        outboxEventPublisher.publish(EventTopics.INVENTORY_RESERVED, item.getProductId().toString(), event);

        log.info("Stock reserved. Reservation ID: {}", savedReservation.getId());
        return inventoryMapper.toDto(savedReservation);
    }

    @Transactional
    public void confirmReservation(UUID orderId) {
        log.info("Confirming reservation for order: {}", orderId);

        List<StockReservation> reservations = reservationRepository.findByOrderIdAndStatus(
                orderId, StockReservation.ReservationStatus.PENDING);

        if (reservations.isEmpty()) {
            log.warn("No pending reservations found for order: {} (likely already confirmed — idempotent skip)", orderId);
            return;
        }

        for (StockReservation reservation : reservations) {
            reservation.confirm();

            InventoryItem item = inventoryItemRepository.findByIdWithLock(reservation.getInventoryItem().getId())
                    .orElseThrow(() -> new ResourceNotFoundException("InventoryItem", "id",
                            reservation.getInventoryItem().getId()));

            int quantityBefore = item.getQuantityOnHand();
            item.confirmReservation(reservation.getQuantity());
            inventoryItemRepository.save(item);

            // Record movement
            recordMovement(item, StockMovement.MovementType.STOCK_OUT, reservation.getQuantity(),
                    quantityBefore, item.getQuantityOnHand(),
                    orderId, "ORDER", "Stock confirmed for order");
        }

        reservationRepository.saveAll(reservations);
        log.info("Reservation confirmed for order: {}", orderId);
    }

    @Transactional
    public void releaseReservation(UUID orderId, String reason) {
        log.info("Releasing reservation for order: {} - Reason: {}", orderId, reason);

        List<StockReservation> reservations = reservationRepository.findByOrderIdAndStatus(
                orderId, StockReservation.ReservationStatus.PENDING);

        if (reservations.isEmpty()) {
            log.warn("No pending reservations found for order: {}", orderId);
            return;
        }

        for (StockReservation reservation : reservations) {
            reservation.release(reason);

            InventoryItem item = inventoryItemRepository.findByIdWithLock(reservation.getInventoryItem().getId())
                    .orElseThrow(() -> new ResourceNotFoundException("InventoryItem", "id",
                            reservation.getInventoryItem().getId()));

            int quantityBefore = item.getQuantityAvailable();
            item.releaseReservation(reservation.getQuantity());
            inventoryItemRepository.save(item);

            // Record movement
            recordMovement(item, StockMovement.MovementType.RELEASED, reservation.getQuantity(),
                    quantityBefore, item.getQuantityAvailable(),
                    orderId, "ORDER", "Stock released: " + reason);

            // Publish event
            InventoryReleasedEvent event = InventoryReleasedEvent.builder()
                    .metadata(EventMetadataBuilder.build("InventoryReleasedEvent", "inventory-service"))
                    .reservationId(reservation.getId().toString())
                    .productId(item.getProductId().toString())
                    .orderId(orderId.toString())
                    .warehouseId(item.getWarehouseId().toString())
                    .quantity(reservation.getQuantity())
                    .reason(reason)
                    .build();
            outboxEventPublisher.publish(EventTopics.INVENTORY_RELEASED, item.getProductId().toString(), event);
        }

        reservationRepository.saveAll(reservations);
        log.info("Reservations released for order: {}", orderId);
    }

    @Transactional
    public InventoryItemDto adjustStock(AdjustStockRequest request) {
        log.info("Adjusting stock for product: {} in warehouse: {}",
                request.getProductId(), request.getWarehouseId());

        InventoryItem item = inventoryItemRepository.findByProductIdAndWarehouseIdWithLock(
                        request.getProductId(), request.getWarehouseId())
                .orElseThrow(() -> new ResourceNotFoundException("InventoryItem",
                        "productId/warehouseId", request.getProductId() + "/" + request.getWarehouseId()));

        int quantityBefore = item.getQuantityAvailable();
        int quantityOnHandBefore = item.getQuantityOnHand();

        switch (request.getMovementType()) {
            case STOCK_IN, ADJUSTMENT_PLUS, RETURN, TRANSFER_IN -> {
                item.setQuantityAvailable(item.getQuantityAvailable() + request.getQuantity());
                item.setQuantityOnHand(item.getQuantityOnHand() + request.getQuantity());
            }
            case STOCK_OUT, ADJUSTMENT_MINUS, DAMAGED, EXPIRED, TRANSFER_OUT -> {
                if (item.getQuantityAvailable() < request.getQuantity()) {
                    throw new BusinessException("Insufficient stock for adjustment");
                }
                item.setQuantityAvailable(item.getQuantityAvailable() - request.getQuantity());
                item.setQuantityOnHand(item.getQuantityOnHand() - request.getQuantity());
            }
            default -> throw new BusinessException("Invalid movement type for adjustment: " + request.getMovementType());
        }

        item.updateStatus();
        InventoryItem savedItem = inventoryItemRepository.save(item);

        // Record movement
        recordMovement(savedItem, request.getMovementType(), request.getQuantity(),
                quantityBefore, savedItem.getQuantityAvailable(),
                request.getReferenceId(), request.getReferenceType(), request.getNotes());

        // Check low stock
        checkAndNotifyLowStock(savedItem);

        log.info("Stock adjusted. New available: {}", savedItem.getQuantityAvailable());
        return inventoryMapper.toDto(savedItem);
    }

    @Transactional(readOnly = true)
    public List<InventoryItemDto> getLowStockItems() {
        return inventoryMapper.toInventoryItemDtoList(inventoryItemRepository.findLowStockItems());
    }

    @Transactional(readOnly = true)
    public List<InventoryItemDto> getItemsNeedingReorder() {
        return inventoryMapper.toInventoryItemDtoList(inventoryItemRepository.findItemsNeedingReorder());
    }

    @Transactional(readOnly = true)
    public Page<InventoryItemDto> searchInventory(String search, InventoryItem.InventoryStatus status,
                                                   UUID warehouseId, Pageable pageable) {
        String trimmedSearch = (search != null && !search.isBlank()) ? search.trim() : null;

        List<Specification<InventoryItem>> specs = new ArrayList<>();
        if (trimmedSearch != null) {
            specs.add(InventorySpecs.matchesSearch(trimmedSearch));
        }
        if (status != null) {
            specs.add(InventorySpecs.hasStatus(status));
        }
        if (warehouseId != null) {
            specs.add(InventorySpecs.inWarehouse(warehouseId));
        }

        Specification<InventoryItem> spec = specs.isEmpty()
                ? Specification.unrestricted()
                : Specification.allOf(specs);

        Page<InventoryItem> page = inventoryItemRepository.findAll(spec, pageable);

        // Enrich with warehouse names
        Map<UUID, String> warehouseNames = new HashMap<>();
        return page.map(item -> {
            InventoryItemDto dto = inventoryMapper.toDto(item);
            dto.setWarehouseName(warehouseNames.computeIfAbsent(item.getWarehouseId(),
                    id -> warehouseRepository.findById(id).map(Warehouse::getName).orElse(null)));
            return dto;
        });
    }

    @Transactional(readOnly = true)
    public InventoryStatsDto getInventoryStats(UUID warehouseId) {
        return InventoryStatsDto.builder()
                .totalItems(inventoryItemRepository.countByWarehouseFilter(warehouseId))
                .inStockCount(inventoryItemRepository.countByStatusAndWarehouseFilter(
                        InventoryItem.InventoryStatus.IN_STOCK, warehouseId))
                .lowStockCount(inventoryItemRepository.countByStatusAndWarehouseFilter(
                        InventoryItem.InventoryStatus.LOW_STOCK, warehouseId))
                .outOfStockCount(inventoryItemRepository.countByStatusAndWarehouseFilter(
                        InventoryItem.InventoryStatus.OUT_OF_STOCK, warehouseId))
                .discontinuedCount(inventoryItemRepository.countByStatusAndWarehouseFilter(
                        InventoryItem.InventoryStatus.DISCONTINUED, warehouseId))
                .totalQuantityOnHand(inventoryItemRepository.sumQuantityOnHandByWarehouseFilter(warehouseId))
                .totalQuantityReserved(inventoryItemRepository.sumQuantityReservedByWarehouseFilter(warehouseId))
                .totalQuantityAvailable(inventoryItemRepository.sumQuantityAvailableByWarehouseFilter(warehouseId))
                .build();
    }

    @Transactional(readOnly = true)
    public Page<StockMovementDto> getStockMovements(UUID inventoryItemId, Pageable pageable) {
        Page<StockMovement> page = movementRepository.findByInventoryItemIdOrderByCreatedAtDesc(
                inventoryItemId, pageable);
        return page.map(inventoryMapper::toDto);
    }

    private void recordMovement(InventoryItem item, StockMovement.MovementType type,
                                int quantity, int quantityBefore, int quantityAfter,
                                UUID referenceId, String referenceType, String notes) {
        StockMovement movement = StockMovement.builder()
                .inventoryItem(item)
                .movementType(type)
                .quantity(quantity)
                .quantityBefore(quantityBefore)
                .quantityAfter(quantityAfter)
                .referenceId(referenceId)
                .referenceType(referenceType)
                .notes(notes)
                .build();
        movementRepository.save(movement);
    }

    // ── Saga response methods (atomic business logic + outbox publish) ──

    /**
     * Reserve stock and publish saga success response atomically via outbox.
     * Self-invocation of reserveStock() bypasses its @Transactional proxy,
     * so both business logic and saga response run in THIS transaction.
     */
    @Transactional
    public void reserveStockForSaga(ReserveStockRequest request, String sagaOrderId, String productId) {
        reserveStock(request);

        InventoryReservationResponse response = InventoryReservationResponse.builder()
                .orderId(sagaOrderId)
                .productId(productId)
                .success(true)
                .build();
        outboxEventPublisher.publish("inventory.reserved.response", sagaOrderId, response);
    }

    /**
     * Publish saga reservation failure response via outbox (separate transaction).
     */
    @Transactional
    public void publishSagaReservationFailure(String orderId, String productId, String reason) {
        InventoryReservationResponse response = InventoryReservationResponse.builder()
                .orderId(orderId)
                .productId(productId)
                .success(false)
                .reason(reason)
                .build();
        outboxEventPublisher.publish("inventory.reserved.response", orderId, response);
    }

    /**
     * Release reservation and publish saga success response atomically via outbox.
     */
    @Transactional
    public void releaseReservationForSaga(UUID orderId, String reason) {
        releaseReservation(orderId, reason);

        InventoryReleaseResponse response = InventoryReleaseResponse.builder()
                .orderId(orderId.toString())
                .success(true)
                .reason(reason)
                .build();
        outboxEventPublisher.publish("inventory.released.response", orderId.toString(), response);
    }

    /**
     * Publish saga release failure response via outbox (separate transaction).
     */
    @Transactional
    public void publishSagaReleaseFailure(String orderId, String reason) {
        InventoryReleaseResponse response = InventoryReleaseResponse.builder()
                .orderId(orderId)
                .success(false)
                .reason(reason)
                .build();
        outboxEventPublisher.publish("inventory.released.response", orderId, response);
    }

    private void checkAndNotifyLowStock(InventoryItem item) {
        if (item.getStatus() == InventoryItem.InventoryStatus.LOW_STOCK ||
                item.getStatus() == InventoryItem.InventoryStatus.OUT_OF_STOCK) {

            LowStockEvent event = LowStockEvent.builder()
                    .metadata(EventMetadataBuilder.build("LowStockEvent", "inventory-service"))
                    .inventoryItemId(item.getId().toString())
                    .productId(item.getProductId().toString())
                    .sku(item.getSku())
                    .warehouseId(item.getWarehouseId().toString())
                    .currentQuantity(item.getQuantityAvailable())
                    .threshold(item.getLowStockThreshold())
                    .status(item.getStatus().name())
                    .build();
            outboxEventPublisher.publish(EventTopics.INVENTORY_LOW_STOCK, item.getProductId().toString(), event);
        }
    }

}
