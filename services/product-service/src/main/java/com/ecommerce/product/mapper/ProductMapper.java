package com.ecommerce.product.mapper;

import com.ecommerce.product.model.dto.*;
import com.ecommerce.product.model.entity.*;
import org.mapstruct.*;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

@Mapper(componentModel = "spring", unmappedTargetPolicy = ReportingPolicy.IGNORE)
public interface ProductMapper {

    // Product mappings
    @Mapping(target = "categories", source = "categories")
    @Mapping(target = "images", source = "images")
    ProductDto toDto(Product product);

    List<ProductDto> toDtoList(List<Product> products);

    @Mapping(target = "id", ignore = true)
    @Mapping(target = "slug", ignore = true)
    @Mapping(target = "status", ignore = true)
    @Mapping(target = "averageRating", ignore = true)
    @Mapping(target = "reviewCount", ignore = true)
    @Mapping(target = "categories", ignore = true)
    @Mapping(target = "images", ignore = true)
    @Mapping(target = "reviews", ignore = true)
    @Mapping(target = "createdAt", ignore = true)
    @Mapping(target = "updatedAt", ignore = true)
    Product toEntity(CreateProductRequest request);

    @Mapping(target = "id", ignore = true)
    @Mapping(target = "slug", ignore = true)
    @Mapping(target = "status", ignore = true)
    @Mapping(target = "averageRating", ignore = true)
    @Mapping(target = "reviewCount", ignore = true)
    @Mapping(target = "categories", ignore = true)
    @Mapping(target = "images", ignore = true)
    @Mapping(target = "reviews", ignore = true)
    @Mapping(target = "createdAt", ignore = true)
    @Mapping(target = "updatedAt", ignore = true)
    void updateEntity(@MappingTarget Product product, UpdateProductRequest request);

    // Category mappings - Response DTO (OWASP API3:2023 compliant)
    @Mapping(target = "parentId", source = "parent.id")
    @Mapping(target = "children", source = "children")
    CategoryResponse toCategoryResponse(Category category);

    List<CategoryResponse> toCategoryResponseList(List<Category> categories);

    // Legacy CategoryDto mappings (for backward compatibility)
    @Mapping(target = "parentId", source = "parent.id")
    @Mapping(target = "children", source = "children")
    CategoryDto toDto(Category category);

    List<CategoryDto> toCategoryDtoList(List<Category> categories);

    Set<CategoryDto> toCategoryDtoSet(Set<Category> categories);

    @Mapping(target = "id", ignore = true)
    @Mapping(target = "slug", ignore = true)
    @Mapping(target = "parent", ignore = true)
    @Mapping(target = "children", ignore = true)
    @Mapping(target = "createdAt", ignore = true)
    @Mapping(target = "updatedAt", ignore = true)
    Category toEntity(CategoryDto dto);

    // Category Request mappings (OWASP API3:2023 compliant - prevents Mass Assignment)
    @Mapping(target = "id", ignore = true)
    @Mapping(target = "slug", ignore = true)
    @Mapping(target = "parent", ignore = true)
    @Mapping(target = "children", ignore = true)
    @Mapping(target = "createdAt", ignore = true)
    @Mapping(target = "updatedAt", ignore = true)
    @Mapping(target = "createdBy", ignore = true)
    @Mapping(target = "updatedBy", ignore = true)
    @Mapping(target = "version", ignore = true)
    @Mapping(target = "deleted", ignore = true)
    Category toEntity(CreateCategoryRequest request);

    @Mapping(target = "id", ignore = true)
    @Mapping(target = "slug", ignore = true)
    @Mapping(target = "parent", ignore = true)
    @Mapping(target = "children", ignore = true)
    @Mapping(target = "createdAt", ignore = true)
    @Mapping(target = "updatedAt", ignore = true)
    @Mapping(target = "createdBy", ignore = true)
    @Mapping(target = "updatedBy", ignore = true)
    @Mapping(target = "version", ignore = true)
    @Mapping(target = "deleted", ignore = true)
    void updateEntity(@MappingTarget Category category, UpdateCategoryRequest request);

    // ProductImage mappings
    ProductImageDto toDto(ProductImage image);

    List<ProductImageDto> toImageDtoList(List<ProductImage> images);

    @Mapping(target = "id", ignore = true)
    @Mapping(target = "product", ignore = true)
    @Mapping(target = "createdAt", ignore = true)
    @Mapping(target = "updatedAt", ignore = true)
    ProductImage toEntity(ProductImageDto dto);

    // Review mappings
    @Mapping(target = "productId", source = "product.id")
    ReviewDto toDto(Review review);

    List<ReviewDto> toReviewDtoList(List<Review> reviews);

    @Mapping(target = "id", ignore = true)
    @Mapping(target = "product", ignore = true)
    @Mapping(target = "status", ignore = true)
    @Mapping(target = "createdAt", ignore = true)
    @Mapping(target = "updatedAt", ignore = true)
    Review toEntity(ReviewDto dto);

    // ProductVariant mappings
    @Mapping(target = "optionValues", expression = "java(mapVariantOptionValues(variant))")
    ProductVariantDto toDto(ProductVariant variant);

    List<ProductVariantDto> toVariantDtoList(List<ProductVariant> variants);

    // ProductVariantOption mappings — values populated in service layer
    @Mapping(target = "values", ignore = true)
    ProductVariantOptionDto toDto(ProductVariantOption option);

    List<ProductVariantOptionDto> toVariantOptionDtoList(List<ProductVariantOption> options);

    default Map<String, String> mapVariantOptionValues(ProductVariant variant) {
        if (variant.getValues() == null || variant.getValues().isEmpty()) {
            return Map.of();
        }
        return variant.getValues().stream()
                .collect(Collectors.toMap(
                        v -> v.getOption().getName(),
                        ProductVariantValue::getValue,
                        (a, b) -> a,
                        LinkedHashMap::new
                ));
    }

}
