package com.ecommerce.user.model.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

/**
 * Preview of points that will be earned from an order.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PointsEarningPreview {

    /**
     * Base points from order amount.
     */
    private Long basePoints;

    /**
     * Bonus points from tier multiplier.
     */
    private Long tierBonusPoints;

    /**
     * Bonus points from promotions.
     */
    private Long promotionBonusPoints;

    /**
     * Total points to be earned.
     */
    private Long totalPoints;

    /**
     * Order amount used for calculation.
     */
    private BigDecimal orderAmount;

    /**
     * Current tier multiplier applied.
     */
    private Double tierMultiplier;

    /**
     * Description of earning calculation.
     */
    private String description;

    /**
     * Message to encourage purchase.
     */
    private String motivationMessage;
}
