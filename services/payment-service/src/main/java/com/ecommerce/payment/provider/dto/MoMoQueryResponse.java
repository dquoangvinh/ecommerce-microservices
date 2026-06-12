package com.ecommerce.payment.provider.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@JsonIgnoreProperties(ignoreUnknown = true)
public class MoMoQueryResponse {
    private String partnerCode;
    private String requestId;
    private String orderId;
    private String extraData;
    private long amount;
    private long transId;
    private String payType;
    private int resultCode;
    private String message;
    private long responseTime;
}
