package com.ecommerce.payment.provider.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@JsonInclude(JsonInclude.Include.NON_NULL)
public class MoMoQueryRequest {
    private String partnerCode;
    private String requestId;
    private String orderId;
    private String lang;
    private String signature;
}
