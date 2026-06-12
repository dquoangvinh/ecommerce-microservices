package com.ecommerce.product.repository;

import com.ecommerce.product.model.entity.PurchaseRecord;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.UUID;

@Repository
public interface PurchaseRecordRepository extends JpaRepository<PurchaseRecord, UUID> {

    boolean existsByUserIdAndProductId(UUID userId, UUID productId);
}
