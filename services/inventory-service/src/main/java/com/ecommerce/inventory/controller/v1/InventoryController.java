package com.ecommerce.inventory.controller.v1;

import com.ecommerce.common.dto.ApiResponse;
import com.ecommerce.inventory.model.dto.*;
import com.ecommerce.inventory.model.entity.InventoryItem;
import com.ecommerce.inventory.service.InventoryService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/inventory")
@RequiredArgsConstructor
public class InventoryController {

    private final InventoryService inventoryService;

    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<InventoryItemDto>> createInventory(
            @Valid @RequestBody CreateInventoryRequest request) {
        InventoryItemDto inventory = inventoryService.createInventory(request);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(inventory, "Inventory created successfully"));
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<InventoryItemDto>> getInventoryById(@PathVariable UUID id) {
        InventoryItemDto inventory = inventoryService.getInventoryById(id);
        return ResponseEntity.ok(ApiResponse.success(inventory));
    }

    @GetMapping("/product/{productId}")
    public ResponseEntity<ApiResponse<List<InventoryItemDto>>> getInventoryByProductId(
            @PathVariable UUID productId) {
        List<InventoryItemDto> inventory = inventoryService.getInventoryByProductId(productId);
        return ResponseEntity.ok(ApiResponse.success(inventory));
    }

    @GetMapping("/product/{productId}/availability")
    public ResponseEntity<ApiResponse<StockAvailabilityResponse>> checkStockAvailability(
            @PathVariable UUID productId) {
        StockAvailabilityResponse availability = inventoryService.checkStockAvailability(productId);
        return ResponseEntity.ok(ApiResponse.success(availability));
    }

    @PostMapping("/batch-availability")
    public ResponseEntity<ApiResponse<BatchStockAvailabilityResponse>> checkBatchStockAvailability(
            @Valid @RequestBody BatchStockAvailabilityRequest request) {
        BatchStockAvailabilityResponse response = inventoryService.checkBatchStockAvailability(request.getProductIds());
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @PostMapping("/reserve")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<StockReservationDto>> reserveStock(
            @Valid @RequestBody ReserveStockRequest request) {
        StockReservationDto reservation = inventoryService.reserveStock(request);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(reservation, "Stock reserved successfully"));
    }

    @PostMapping("/reserve/{orderId}/confirm")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<Void>> confirmReservation(@PathVariable UUID orderId) {
        inventoryService.confirmReservation(orderId);
        return ResponseEntity.ok(ApiResponse.success(null, "Reservation confirmed"));
    }

    @PostMapping("/reserve/{orderId}/release")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<Void>> releaseReservation(
            @PathVariable UUID orderId,
            @RequestParam(defaultValue = "Order cancelled") String reason) {
        inventoryService.releaseReservation(orderId, reason);
        return ResponseEntity.ok(ApiResponse.success(null, "Reservation released"));
    }

    @PostMapping("/adjust")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<InventoryItemDto>> adjustStock(
            @Valid @RequestBody AdjustStockRequest request) {
        InventoryItemDto inventory = inventoryService.adjustStock(request);
        return ResponseEntity.ok(ApiResponse.success(inventory, "Stock adjusted successfully"));
    }

    @GetMapping("/search")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<Page<InventoryItemDto>>> searchInventory(
            @RequestParam(required = false) String search,
            @RequestParam(required = false) InventoryItem.InventoryStatus status,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size,
            @RequestParam(defaultValue = "createdAt") String sortBy,
            @RequestParam(defaultValue = "desc") String sortDir) {
        Sort sort = sortDir.equalsIgnoreCase("asc")
                ? Sort.by(sortBy).ascending()
                : Sort.by(sortBy).descending();
        PageRequest pageable = PageRequest.of(page, size, sort);
        Page<InventoryItemDto> result = inventoryService.searchInventory(search, status, null, pageable);
        return ResponseEntity.ok(ApiResponse.success(result));
    }

    @GetMapping("/stats")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<InventoryStatsDto>> getInventoryStats() {
        InventoryStatsDto stats = inventoryService.getInventoryStats(null);
        return ResponseEntity.ok(ApiResponse.success(stats));
    }

    @GetMapping("/{id}/movements")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<Page<StockMovementDto>>> getStockMovements(
            @PathVariable UUID id,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        PageRequest pageable = PageRequest.of(page, size);
        Page<StockMovementDto> movements = inventoryService.getStockMovements(id, pageable);
        return ResponseEntity.ok(ApiResponse.success(movements));
    }

}
