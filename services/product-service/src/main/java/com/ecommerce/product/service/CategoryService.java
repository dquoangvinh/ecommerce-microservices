package com.ecommerce.product.service;

import com.ecommerce.common.exception.BusinessException;
import com.ecommerce.common.exception.ResourceNotFoundException;
import com.ecommerce.common.util.SlugUtils;
import com.ecommerce.product.mapper.ProductMapper;
import com.ecommerce.product.model.dto.CategoryResponse;
import com.ecommerce.product.model.dto.CreateCategoryRequest;
import com.ecommerce.product.model.dto.UpdateCategoryRequest;
import com.ecommerce.product.model.entity.Category;
import com.ecommerce.product.repository.CategoryRepository;
import com.ecommerce.product.repository.ProductRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class CategoryService {

    private final CategoryRepository categoryRepository;
    private final ProductRepository productRepository;
    private final ProductMapper productMapper;

    @Transactional
    public CategoryResponse createCategory(CreateCategoryRequest request) {
        log.info("Creating category: {}", request.getName());

        if (categoryRepository.existsByName(request.getName())) {
            throw new BusinessException("Category with name '" + request.getName() + "' already exists");
        }

        Category category = new Category();
        category.setName(request.getName());
        category.setSlug(generateUniqueSlug(request.getName()));
        category.setDescription(request.getDescription());
        category.setImageUrl(request.getImageUrl());
        category.setSortOrder(request.getSortOrder() != null ? request.getSortOrder() : 0);
        category.setActive(request.getActive() != null ? request.getActive() : true);

        if (request.getParentId() != null) {
            Category parent = categoryRepository.findById(request.getParentId())
                    .orElseThrow(() -> new ResourceNotFoundException("Category", "id", request.getParentId()));
            category.setParent(parent);
        }

        Category savedCategory = categoryRepository.save(category);
        log.info("Category created with id: {}", savedCategory.getId());

        return productMapper.toCategoryResponse(savedCategory);
    }

    @Transactional
    public CategoryResponse updateCategory(UUID id, UpdateCategoryRequest request) {
        log.info("Updating category: {}", id);

        Category category = categoryRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Category", "id", id));

        if (request.getName() != null && !request.getName().equals(category.getName())) {
            if (categoryRepository.existsByName(request.getName())) {
                throw new BusinessException("Category with name '" + request.getName() + "' already exists");
            }
            category.setName(request.getName());
            category.setSlug(generateUniqueSlug(request.getName(), id));
        }

        if (request.getDescription() != null) {
            category.setDescription(request.getDescription());
        }
        if (request.getImageUrl() != null) {
            category.setImageUrl(request.getImageUrl());
        }
        if (request.getSortOrder() != null) {
            category.setSortOrder(request.getSortOrder());
        }
        if (request.getActive() != null) {
            category.setActive(request.getActive());
        }

        if (request.getParentId() != null) {
            if (request.getParentId().equals(id)) {
                throw new BusinessException("Category cannot be its own parent");
            }
            Category parent = categoryRepository.findById(request.getParentId())
                    .orElseThrow(() -> new ResourceNotFoundException("Category", "id", request.getParentId()));
            category.setParent(parent);
        } else {
            category.setParent(null);
        }

        Category updatedCategory = categoryRepository.save(category);
        log.info("Category updated: {}", id);

        return productMapper.toCategoryResponse(updatedCategory);
    }

    @Transactional(readOnly = true)
    public CategoryResponse getCategoryById(UUID id) {
        Category category = categoryRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Category", "id", id));
        return productMapper.toCategoryResponse(category);
    }

    @Transactional(readOnly = true)
    public CategoryResponse getCategoryBySlug(String slug) {
        Category category = categoryRepository.findBySlug(slug)
                .orElseThrow(() -> new ResourceNotFoundException("Category", "slug", slug));
        return productMapper.toCategoryResponse(category);
    }

    @Transactional(readOnly = true)
    public List<CategoryResponse> getAllCategories() {
        return productMapper.toCategoryResponseList(categoryRepository.findAll());
    }

    @Transactional(readOnly = true)
    public List<CategoryResponse> getRootCategories() {
        return productMapper.toCategoryResponseList(categoryRepository.findByParentIsNullOrderBySortOrderAsc());
    }

    @Transactional(readOnly = true)
    public List<CategoryResponse> getActiveRootCategories() {
        return productMapper.toCategoryResponseList(categoryRepository.findActiveRootCategories());
    }

    @Transactional(readOnly = true)
    public List<CategoryResponse> getCategoryChildren(UUID parentId) {
        return productMapper.toCategoryResponseList(categoryRepository.findByParentIdOrderBySortOrderAsc(parentId));
    }

    @Transactional(readOnly = true)
    public List<CategoryResponse> getCategoryTree() {
        return productMapper.toCategoryResponseList(categoryRepository.findAllWithChildren());
    }

    @Transactional
    public void deleteCategory(UUID id) {
        log.info("Deleting category: {}", id);

        Category category = categoryRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Category", "id", id));

        if (category.getChildren() != null && !category.getChildren().isEmpty()) {
            throw new BusinessException("Cannot delete category with children. Delete children first.");
        }

        if (productRepository.existsByCategoryId(id)) {
            throw new BusinessException("Cannot delete category with products. Remove products first.");
        }

        categoryRepository.delete(category);
        log.info("Category deleted: {}", id);
    }

    private String generateUniqueSlug(String name) {
        return generateUniqueSlug(name, null);
    }

    private String generateUniqueSlug(String name, UUID excludeId) {
        String baseSlug = SlugUtils.slugify(name);
        String slug = baseSlug;
        int counter = 1;

        while (categoryRepository.existsBySlug(slug)) {
            Category existing = categoryRepository.findBySlug(slug).orElse(null);
            if (existing != null && existing.getId().equals(excludeId)) {
                return slug;
            }
            slug = baseSlug + "-" + counter++;
        }

        return slug;
    }

}
