package com.ecommerce.order.model.dto;

import com.ecommerce.order.model.entity.OrderNote;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.UUID;

/**
 * DTO for order note responses.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class OrderNoteDto {

    private UUID id;
    private UUID orderId;
    private UUID authorId;
    private String authorName;
    private String content;
    private OrderNote.NoteType noteType;
    private boolean internal;
    private Instant createdAt;
    private Instant updatedAt;
}
