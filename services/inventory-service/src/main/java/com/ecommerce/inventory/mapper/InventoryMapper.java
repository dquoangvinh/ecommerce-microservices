package com.ecommerce.inventory.mapper;

import com.ecommerce.inventory.model.dto.*;
import com.ecommerce.inventory.model.entity.*;
import org.mapstruct.*;

import java.util.List;

@Mapper(componentModel = "spring", unmappedTargetPolicy = ReportingPolicy.IGNORE)
public interface InventoryMapper {

    // InventoryItem mappings
    @Mapping(target = "warehouseName", ignore = true)
    InventoryItemDto toDto(InventoryItem entity);

    List<InventoryItemDto> toInventoryItemDtoList(List<InventoryItem> entities);

    @Mapping(target = "id", ignore = true)
    @Mapping(target = "quantityAvailable", source = "initialQuantity")
    @Mapping(target = "quantityOnHand", source = "initialQuantity")
    @Mapping(target = "quantityReserved", constant = "0")
    @Mapping(target = "status", ignore = true)
    @Mapping(target = "reservations", ignore = true)
    @Mapping(target = "movements", ignore = true)
    @Mapping(target = "createdAt", ignore = true)
    @Mapping(target = "updatedAt", ignore = true)
    InventoryItem toEntity(CreateInventoryRequest request);

    // Warehouse mappings
    WarehouseDto toDto(Warehouse entity);

    List<WarehouseDto> toWarehouseDtoList(List<Warehouse> entities);

    @Mapping(target = "id", ignore = true)
    @Mapping(target = "inventoryItems", ignore = true)
    @Mapping(target = "createdAt", ignore = true)
    @Mapping(target = "updatedAt", ignore = true)
    Warehouse toEntity(WarehouseDto dto);

    // StockReservation mappings
    @Mapping(target = "inventoryItemId", source = "inventoryItem.id")
    @Mapping(target = "productId", source = "inventoryItem.productId")
    StockReservationDto toDto(StockReservation entity);

    List<StockReservationDto> toReservationDtoList(List<StockReservation> entities);

    // StockMovement mappings
    @Mapping(target = "inventoryItemId", source = "inventoryItem.id")
    @Mapping(target = "productId", source = "inventoryItem.productId")
    StockMovementDto toDto(StockMovement entity);

    List<StockMovementDto> toMovementDtoList(List<StockMovement> entities);

}
