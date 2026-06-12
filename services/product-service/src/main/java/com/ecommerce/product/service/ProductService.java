package com.ecommerce.product.service;

import com.ecommerce.common.exception.ResourceNotFoundException;
import com.ecommerce.common.util.SlugUtils;
import com.ecommerce.event.dto.ProductCreatedEvent;
import com.ecommerce.event.dto.ProductDeletedEvent;
import com.ecommerce.event.dto.ProductUpdatedEvent;
import com.ecommerce.event.base.EventTopics;
import com.ecommerce.event.config.EventMetadataBuilder;
import com.ecommerce.event.outbox.OutboxEventPublisher;
import com.ecommerce.product.mapper.ProductMapper;
import com.ecommerce.product.model.dto.CreateProductRequest;
import com.ecommerce.product.model.dto.CreateVariantOptionRequest;
import com.ecommerce.product.model.dto.CreateVariantRequest;
import com.ecommerce.product.model.dto.ProductDto;
import com.ecommerce.product.model.dto.UpdateProductRequest;
import com.ecommerce.product.model.entity.Category;
import com.ecommerce.product.model.entity.Product;
import com.ecommerce.product.model.entity.ProductImage;
import com.ecommerce.product.model.entity.ProductVariant;
import com.ecommerce.product.model.entity.ProductVariantOption;
import com.ecommerce.product.model.entity.ProductVariantValue;
import com.ecommerce.product.repository.CategoryRepository;
import com.ecommerce.product.repository.ProductImageRepository;
import com.ecommerce.product.repository.ProductRepository;
import com.ecommerce.product.repository.ProductVariantOptionRepository;
import com.ecommerce.product.repository.ProductVariantRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import jakarta.persistence.criteria.Join;
import org.springframework.data.jpa.domain.Specification;

import java.time.Instant;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class ProductService {

    private final ProductRepository productRepository;
    private final CategoryRepository categoryRepository;
    private final ProductImageRepository productImageRepository;
    private final ProductVariantRepository variantRepository;
    private final ProductVariantOptionRepository variantOptionRepository;
    private final ProductMapper productMapper;
    private final OutboxEventPublisher outboxEventPublisher;

    @Transactional
    public ProductDto createProduct(CreateProductRequest request) {
        log.info("Creating product: {}", request.getName());

        Product product = productMapper.toEntity(request);
        product.setSlug(generateUniqueSlug(request.getName()));
        product.setStatus(Product.ProductStatus.DRAFT);
        product.setAverageRating(BigDecimal.ZERO);
        product.setReviewCount(0);

        // Set categories
        if (request.getCategoryIds() != null && !request.getCategoryIds().isEmpty()) {
            Set<Category> categories = new HashSet<>(categoryRepository.findByIds(request.getCategoryIds()));
            product.setCategories(categories);
        }

        Product savedProduct = productRepository.save(product);

        // Save images
        if (request.getImages() != null && !request.getImages().isEmpty()) {
            List<ProductImage> images = request.getImages().stream()
                    .map(dto -> {
                        ProductImage image = productMapper.toEntity(dto);
                        image.setProduct(savedProduct);
                        return image;
                    })
                    .toList();
            productImageRepository.saveAll(images);
            savedProduct.setImages(images);
        }

        // Save variants
        saveVariants(savedProduct, request.getVariantOptions(), request.getVariants());

        // Publish event (fat event — carries full state for downstream consumers)
        String categoryId = savedProduct.getCategories() != null && !savedProduct.getCategories().isEmpty()
                ? savedProduct.getCategories().iterator().next().getId().toString() : null;
        String categoryName = savedProduct.getCategories() != null && !savedProduct.getCategories().isEmpty()
                ? savedProduct.getCategories().iterator().next().getName() : null;
        ProductCreatedEvent event = ProductCreatedEvent.builder()
                .metadata(EventMetadataBuilder.build("ProductCreatedEvent", "product-service"))
                .productId(savedProduct.getId().toString())
                .name(savedProduct.getName())
                .sku(savedProduct.getSku())
                .price(savedProduct.getPrice().toPlainString())
                .description(savedProduct.getDescription())
                .categoryId(categoryId)
                .categoryName(categoryName)
                .build();
        outboxEventPublisher.publish(EventTopics.PRODUCT_CREATED, savedProduct.getId().toString(), event);

        log.info("Product created with id: {}", savedProduct.getId());
        ProductDto dto = productMapper.toDto(savedProduct);
        populateVariantOptionValues(dto);
        return dto;
    }

    @Transactional
    public ProductDto updateProduct(UUID id, UpdateProductRequest request) {
        log.info("Updating product: {}", id);

        Product product = productRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Product", "id", id));

        // Update basic fields
        if (request.getName() != null) {
            product.setName(request.getName());
            product.setSlug(generateUniqueSlug(request.getName(), id));
        }
        if (request.getDescription() != null) {
            product.setDescription(request.getDescription());
        }
        if (request.getShortDescription() != null) {
            product.setShortDescription(request.getShortDescription());
        }
        if (request.getSku() != null) {
            product.setSku(request.getSku());
        }
        if (request.getPrice() != null) {
            product.setPrice(request.getPrice());
        }
        if (request.getCompareAtPrice() != null) {
            product.setCompareAtPrice(request.getCompareAtPrice());
        }
        if (request.getStatus() != null) {
            product.setStatus(request.getStatus());
        }
        if (request.getFeatured() != null) {
            product.setFeatured(request.getFeatured());
        }

        // Update categories
        if (request.getCategoryIds() != null) {
            Set<Category> categories = new HashSet<>(categoryRepository.findByIds(request.getCategoryIds()));
            product.setCategories(categories);
        }

        // Update images
        if (request.getImages() != null) {
            productImageRepository.deleteByProductId(id);
            List<ProductImage> images = request.getImages().stream()
                    .map(dto -> {
                        ProductImage image = productMapper.toEntity(dto);
                        image.setProduct(product);
                        return image;
                    })
                    .toList();
            productImageRepository.saveAll(images);
            product.setImages(images);
        }

        // Update variants (delete-then-insert strategy)
        if (request.getVariantOptions() != null) {
            variantRepository.deleteByProductId(id);
            variantOptionRepository.deleteByProductId(id);
            product.setVariantOptions(new ArrayList<>());
            product.setVariants(new ArrayList<>());
            saveVariants(product, request.getVariantOptions(), request.getVariants());
        }

        Product updatedProduct = productRepository.save(product);

        // Publish event (fat event — carries full state for downstream consumers)
        String updCategoryId = updatedProduct.getCategories() != null && !updatedProduct.getCategories().isEmpty()
                ? updatedProduct.getCategories().iterator().next().getId().toString() : null;
        String updCategoryName = updatedProduct.getCategories() != null && !updatedProduct.getCategories().isEmpty()
                ? updatedProduct.getCategories().iterator().next().getName() : null;
        ProductUpdatedEvent event = ProductUpdatedEvent.builder()
                .metadata(EventMetadataBuilder.build("ProductUpdatedEvent", "product-service"))
                .productId(updatedProduct.getId().toString())
                .name(updatedProduct.getName())
                .sku(updatedProduct.getSku())
                .price(updatedProduct.getPrice().toPlainString())
                .status(updatedProduct.getStatus().name())
                .description(updatedProduct.getDescription())
                .categoryId(updCategoryId)
                .categoryName(updCategoryName)
                .build();
        outboxEventPublisher.publish(EventTopics.PRODUCT_UPDATED, updatedProduct.getId().toString(), event);

        log.info("Product updated: {}", id);
        ProductDto dto = productMapper.toDto(updatedProduct);
        populateVariantOptionValues(dto);
        return dto;
    }

    @Transactional(readOnly = true)
    public ProductDto getProductById(UUID id) {
        Product product = productRepository.findByIdWithVariants(id)
                .orElseThrow(() -> new ResourceNotFoundException("Product", "id", id));
        ProductDto dto = productMapper.toDto(product);
        populateVariantOptionValues(dto);
        return dto;
    }

    @Transactional(readOnly = true)
    public ProductDto getProductBySlug(String slug) {
        Product product = productRepository.findBySlug(slug)
                .orElseThrow(() -> new ResourceNotFoundException("Product", "slug", slug));
        ProductDto dto = productMapper.toDto(product);
        populateVariantOptionValues(dto);
        return dto;
    }

    @Transactional(readOnly = true)
    public Page<ProductDto> getAllProducts(Pageable pageable) {
        return productRepository.findAll(pageable)
                .map(productMapper::toDto);
    }

    @Transactional(readOnly = true)
    public List<ProductDto> getProductsByIds(List<UUID> ids) {
        if (ids == null || ids.isEmpty()) {
            return List.of();
        }
        return productRepository.findByIds(ids).stream()
                .map(productMapper::toDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public Page<ProductDto> getActiveProducts(Pageable pageable) {
        return productRepository.findByStatus(Product.ProductStatus.ACTIVE, pageable)
                .map(productMapper::toDto);
    }

    @Transactional(readOnly = true)
    public Page<ProductDto> getFeaturedProducts(Pageable pageable) {
        return productRepository.findByFeaturedTrue(pageable)
                .map(productMapper::toDto);
    }

    @Transactional(readOnly = true)
    public Page<ProductDto> getProductsByCategory(UUID categoryId, Pageable pageable) {
        return productRepository.findByCategoryIdAndStatus(categoryId, Product.ProductStatus.ACTIVE, pageable)
                .map(productMapper::toDto);
    }

    @Transactional(readOnly = true)
    public Page<ProductDto> getProductsByPriceRange(BigDecimal minPrice, BigDecimal maxPrice, Pageable pageable) {
        return productRepository.findByPriceRangeAndStatus(minPrice, maxPrice, Product.ProductStatus.ACTIVE, pageable)
                .map(productMapper::toDto);
    }

    @Transactional(readOnly = true)
    public Page<ProductDto> searchProducts(String keyword, Pageable pageable) {
        return productRepository.searchByKeyword(keyword, pageable)
                .map(productMapper::toDto);
    }

    @Transactional(readOnly = true)
    public Page<ProductDto> searchWithFilters(String search, String categorySlug, UUID categoryId,
                                              BigDecimal minPrice, BigDecimal maxPrice,
                                              String status, Boolean featured, String sortBy, Pageable pageable) {
        // Sanitize sort fields from Pageable (Spring resolves ?sort=field,dir automatically).
        // Map frontend field names to actual entity properties to prevent PropertyNotFoundException.
        if (pageable.getSort().isSorted()) {
            List<Sort.Order> mappedOrders = pageable.getSort().stream().map(order -> {
                String mapped = switch (order.getProperty()) {
                    case "soldCount" -> "reviewCount"; // no soldCount field — use reviewCount as popularity proxy
                    case "price", "createdAt", "averageRating", "reviewCount", "name" -> order.getProperty();
                    default -> "createdAt"; // safe fallback for unknown fields
                };
                return new Sort.Order(order.getDirection(), mapped);
            }).toList();
            pageable = PageRequest.of(pageable.getPageNumber(), pageable.getPageSize(), Sort.by(mappedOrders));
        }
        // Also support explicit sortBy param (legacy, e.g., "price,asc")
        if (sortBy != null && !sortBy.isBlank()) {
            String[] parts = sortBy.split(",");
            String field = parts[0];
            Sort.Direction direction = parts.length > 1 && "desc".equalsIgnoreCase(parts[1])
                    ? Sort.Direction.DESC : Sort.Direction.ASC;
            field = switch (field) {
                case "soldCount" -> "reviewCount";
                case "price", "createdAt", "averageRating", "reviewCount", "name" -> field;
                default -> "createdAt";
            };
            pageable = PageRequest.of(pageable.getPageNumber(), pageable.getPageSize(), Sort.by(direction, field));
        }
        // Status filter (default to ACTIVE)
        Product.ProductStatus productStatus = Product.ProductStatus.ACTIVE;
        if (status != null && !status.isBlank()) {
            try {
                productStatus = Product.ProductStatus.valueOf(status);
            } catch (IllegalArgumentException ignored) {
                // Keep ACTIVE as default
            }
        }
        final Product.ProductStatus finalStatus = productStatus;
        // Start with status predicate (always required)
        Specification<Product> spec = (root, query, cb) -> cb.equal(root.get("status"), finalStatus);

        // Text search (name or description)
        if (search != null && !search.isBlank()) {
            String pattern = "%" + search.toLowerCase() + "%";
            spec = spec.and((root, query, cb) -> cb.or(
                    cb.like(cb.lower(root.get("name")), pattern),
                    cb.like(cb.lower(root.get("description")), pattern)
            ));
        }

        // Category filter by slug
        if (categorySlug != null && !categorySlug.isBlank()) {
            spec = spec.and((root, query, cb) -> {
                Join<Product, Category> join = root.join("categories");
                return cb.equal(join.get("slug"), categorySlug);
            });
        }

        // Category filter by ID (with hierarchy support: parent includes children)
        if (categoryId != null) {
            // Collect category IDs to filter — if parent, include all child IDs
            List<UUID> categoryIds = new ArrayList<>();
            categoryIds.add(categoryId);
            categoryRepository.findById(categoryId).ifPresent(cat -> {
                if (cat.getParent() == null) {
                    // This is a root/parent category — include all children
                    List<Category> children = categoryRepository.findByParentIdOrderBySortOrderAsc(categoryId);
                    children.forEach(child -> categoryIds.add(child.getId()));
                }
            });
            spec = spec.and((root, query, cb) -> {
                Join<Product, Category> join = root.join("categories");
                return join.get("id").in(categoryIds);
            });
        }

        // Price range
        if (minPrice != null) {
            spec = spec.and((root, query, cb) -> cb.greaterThanOrEqualTo(root.get("price"), minPrice));
        }
        if (maxPrice != null) {
            spec = spec.and((root, query, cb) -> cb.lessThanOrEqualTo(root.get("price"), maxPrice));
        }

        // Featured
        if (featured != null) {
            spec = spec.and((root, query, cb) -> cb.equal(root.get("featured"), featured));
        }

        return productRepository.findAll(spec, pageable).map(productMapper::toDto);
    }

    @Transactional
    public void deleteProduct(UUID id) {
        log.info("Deleting product: {}", id);

        if (!productRepository.existsById(id)) {
            throw new ResourceNotFoundException("Product", "id", id);
        }

        productImageRepository.deleteByProductId(id);
        productRepository.deleteById(id);

        // Publish delete event
        ProductDeletedEvent event = ProductDeletedEvent.builder()
                .metadata(EventMetadataBuilder.build("ProductDeletedEvent", "product-service"))
                .productId(id.toString())
                .build();
        outboxEventPublisher.publish(EventTopics.PRODUCT_DELETED, id.toString(), event);

        log.info("Product deleted: {}", id);
    }

    @Transactional
    public ProductDto updateProductStatus(UUID id, Product.ProductStatus status) {
        Product product = productRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Product", "id", id));

        product.setStatus(status);
        Product updatedProduct = productRepository.save(product);

        return productMapper.toDto(updatedProduct);
    }

    // ==================== Private Helper Methods ====================

    private void saveVariants(Product product,
                              List<CreateVariantOptionRequest> optionRequests,
                              List<CreateVariantRequest> variantRequests) {
        if (optionRequests == null || optionRequests.isEmpty()) {
            return;
        }

        // 1. Save variant options (axes: Color, Storage, etc.)
        Map<String, ProductVariantOption> optionsByName = new LinkedHashMap<>();
        for (int i = 0; i < optionRequests.size(); i++) {
            CreateVariantOptionRequest req = optionRequests.get(i);
            ProductVariantOption option = ProductVariantOption.builder()
                    .product(product)
                    .name(req.getName())
                    .displayOrder(req.getDisplayOrder() != null ? req.getDisplayOrder() : i)
                    .build();
            ProductVariantOption saved = variantOptionRepository.save(option);
            optionsByName.put(saved.getName(), saved);
        }
        product.setVariantOptions(new ArrayList<>(optionsByName.values()));

        // 2. Save variants (each SKU combination)
        if (variantRequests == null || variantRequests.isEmpty()) {
            return;
        }

        BigDecimal minPrice = null;
        List<ProductVariant> variantEntities = new ArrayList<>();

        for (int i = 0; i < variantRequests.size(); i++) {
            CreateVariantRequest req = variantRequests.get(i);
            ProductVariant variant = ProductVariant.builder()
                    .product(product)
                    .sku(req.getSku())
                    .price(req.getPrice())
                    .compareAtPrice(req.getCompareAtPrice())
                    .imageUrl(req.getImageUrl())
                    .defaultVariant(req.isDefaultVariant())
                    .sortOrder(req.getSortOrder() != null ? req.getSortOrder() : i)
                    .build();

            // Create variant values
            List<ProductVariantValue> values = new ArrayList<>();
            for (Map.Entry<String, String> entry : req.getOptionValues().entrySet()) {
                ProductVariantOption option = optionsByName.get(entry.getKey());
                if (option != null) {
                    ProductVariantValue value = new ProductVariantValue();
                    value.setVariant(variant);
                    value.setOption(option);
                    value.setValue(entry.getValue());
                    values.add(value);
                }
            }
            variant.setValues(values);
            variantEntities.add(variantRepository.save(variant));

            // Track min price
            if (minPrice == null || req.getPrice().compareTo(minPrice) < 0) {
                minPrice = req.getPrice();
            }
        }

        product.setVariants(variantEntities);

        // Auto-set product price to min variant price
        if (minPrice != null) {
            product.setPrice(minPrice);
            productRepository.save(product);
        }
    }

    /**
     * Populate the 'values' list on each ProductVariantOptionDto by collecting
     * distinct values from variants' optionValues map, preserving sort order.
     */
    private void populateVariantOptionValues(ProductDto dto) {
        if (dto.getVariantOptions() == null || dto.getVariants() == null) {
            return;
        }
        // Build a map: optionName -> ordered list of distinct values
        Map<String, List<String>> optionValuesMap = new LinkedHashMap<>();
        for (var variant : dto.getVariants()) {
            if (variant.getOptionValues() == null) continue;
            for (var entry : variant.getOptionValues().entrySet()) {
                optionValuesMap
                        .computeIfAbsent(entry.getKey(), k -> new ArrayList<>());
                List<String> vals = optionValuesMap.get(entry.getKey());
                if (!vals.contains(entry.getValue())) {
                    vals.add(entry.getValue());
                }
            }
        }
        // Sort variant options by displayOrder, then assign values
        dto.getVariantOptions().sort(Comparator.comparing(
                o -> o.getDisplayOrder() != null ? o.getDisplayOrder() : 0));
        for (var optionDto : dto.getVariantOptions()) {
            List<String> values = optionValuesMap.getOrDefault(optionDto.getName(), List.of());
            optionDto.setValues(values);
        }
        // Sort variants by sortOrder
        dto.getVariants().sort(Comparator.comparing(
                v -> v.getSortOrder() != null ? v.getSortOrder() : 0));
    }

    private String generateUniqueSlug(String name) {
        return generateUniqueSlug(name, null);
    }

    private String generateUniqueSlug(String name, UUID excludeId) {
        String baseSlug = SlugUtils.slugify(name);
        String slug = baseSlug;
        int counter = 1;

        while (productRepository.existsBySlug(slug)) {
            Product existingProduct = productRepository.findBySlug(slug).orElse(null);
            if (existingProduct != null && existingProduct.getId().equals(excludeId)) {
                return slug;
            }
            slug = baseSlug + "-" + counter++;
        }

        return slug;
    }

}
