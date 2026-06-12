package com.ecommerce.payment.mapper;

import com.ecommerce.payment.model.dto.RefundDto;
import com.ecommerce.payment.model.entity.Refund;
import org.mapstruct.Mapper;
import org.mapstruct.NullValuePropertyMappingStrategy;

import java.util.List;

@Mapper(componentModel = "spring",
        nullValuePropertyMappingStrategy = NullValuePropertyMappingStrategy.IGNORE)
public interface RefundMapper {

    RefundDto toDto(Refund refund);

    List<RefundDto> toDtoList(List<Refund> refunds);

}
