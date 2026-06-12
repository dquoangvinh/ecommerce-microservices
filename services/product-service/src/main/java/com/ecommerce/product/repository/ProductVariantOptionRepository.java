package com.ecommerce.product.repository;

import com.ecommerce.product.model.entity.ProductVariantOption;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface ProductVariantOptionRepository extends JpaRepository<ProductVariantOption, UUID> {

    List<ProductVariantOption> findByProductId(UUID productId);

    @Modifying
    @Query("DELETE FROM ProductVariantOption o WHERE o.product.id = :productId")
    void deleteByProductId(UUID productId);

}
