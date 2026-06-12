package com.ecommerce.product.integration;

import com.ecommerce.product.config.TestSecurityConfig;
import com.ecommerce.product.model.entity.Category;
import com.ecommerce.product.model.entity.Product;
import com.ecommerce.product.repository.CategoryRepository;
import com.ecommerce.product.repository.ProductRepository;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.testcontainers.containers.GenericContainer;
import org.testcontainers.kafka.KafkaContainer;
import org.testcontainers.postgresql.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.utility.DockerImageName;

import java.math.BigDecimal;
import java.util.UUID;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/**
 * Integration tests for Product Service API.
 * Uses Testcontainers for PostgreSQL, Redis, and Kafka to ensure realistic testing environment.
 *
 * These tests replace the frontend E2E tests for API health checks:
 * - frontend/web-app/e2e/payment.spec.ts -> "Product API should return products"
 * - Actuator health check for product-service
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@AutoConfigureMockMvc
@Testcontainers
@ActiveProfiles("test")
@Import(TestSecurityConfig.class)
@TestMethodOrder(MethodOrderer.OrderAnnotation.class)
class ProductApiIntegrationTest {

    @Container
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>(
            DockerImageName.parse("postgres:16-alpine"))
            .withDatabaseName("product_test_db")
            .withUsername("test")
            .withPassword("test");

    @Container
    static GenericContainer<?> redis = new GenericContainer<>(
            DockerImageName.parse("redis:7-alpine"))
            .withExposedPorts(6379);

    @Container
    static KafkaContainer kafka = new KafkaContainer(
            DockerImageName.parse("confluentinc/cp-kafka:7.5.0"));

    @DynamicPropertySource
    static void configureProperties(DynamicPropertyRegistry registry) {
        // PostgreSQL properties
        registry.add("spring.datasource.url", postgres::getJdbcUrl);
        registry.add("spring.datasource.username", postgres::getUsername);
        registry.add("spring.datasource.password", postgres::getPassword);

        // Redis properties
        registry.add("spring.data.redis.host", redis::getHost);
        registry.add("spring.data.redis.port", () -> redis.getMappedPort(6379));

        // Kafka properties
        registry.add("spring.kafka.bootstrap-servers", kafka::getBootstrapServers);

        // JPA - use create-drop for tests
        registry.add("spring.jpa.hibernate.ddl-auto", () -> "create-drop");

        // Flyway - disable for tests
        registry.add("spring.flyway.enabled", () -> "false");

        // Disable OAuth2 auto-configuration for tests
        registry.add("app.security.oauth2.enabled", () -> "false");
    }

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ProductRepository productRepository;

    @Autowired
    private CategoryRepository categoryRepository;

    private Category testCategory;

    @BeforeEach
    void setUp() {
        // Create a test category if not exists
        testCategory = categoryRepository.findBySlug("test-category")
                .orElseGet(() -> {
                    Category category = Category.builder()
                            .name("Test Category")
                            .slug("test-category")
                            .description("Category for integration tests")
                            .build();
                    return categoryRepository.save(category);
                });
    }

    @Nested
    @DisplayName("Actuator Health Check Tests")
    class ActuatorHealthCheckTests {

        @Test
        @Order(1)
        @DisplayName("should return healthy status from actuator")
        void shouldReturnHealthyStatus() throws Exception {
            // This test verifies the service health endpoint
            // Equivalent to: frontend health check for product-service
            mockMvc.perform(get("/actuator/health"))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.status").value("UP"));
        }
    }

    @Nested
    @DisplayName("Product API Tests")
    class ProductApiTests {

        @Test
        @Order(2)
        @DisplayName("should return products from API")
        void shouldReturnProductsFromApi() throws Exception {
            // Create test products
            createTestProduct("Test Product 1", "test-product-1", new BigDecimal("100000"));
            createTestProduct("Test Product 2", "test-product-2", new BigDecimal("200000"));

            // This test verifies the products endpoint returns products
            // Equivalent to: frontend/web-app/e2e/payment.spec.ts -> "Product API should return products"
            mockMvc.perform(get("/api/v1/products")
                            .param("page", "0")
                            .param("size", "10"))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.success").value(true))
                    .andExpect(jsonPath("$.data.content").isArray())
                    .andExpect(jsonPath("$.data.content.length()").value(org.hamcrest.Matchers.greaterThan(0)))
                    .andExpect(jsonPath("$.data.totalElements").value(org.hamcrest.Matchers.greaterThan(0)));
        }

        @Test
        @DisplayName("should return empty page when no products exist")
        void shouldReturnEmptyPageWhenNoProducts() throws Exception {
            // Clean up all products
            productRepository.deleteAll();

            mockMvc.perform(get("/api/v1/products")
                            .param("page", "0")
                            .param("size", "10"))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.success").value(true))
                    .andExpect(jsonPath("$.data.content").isArray())
                    .andExpect(jsonPath("$.data.totalElements").value(0));
        }

        @Test
        @DisplayName("should return product by ID")
        void shouldReturnProductById() throws Exception {
            // Create a test product
            Product product = createTestProduct("Test Product For ID", "test-product-id", new BigDecimal("150000"));

            mockMvc.perform(get("/api/v1/products/{id}", product.getId()))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.success").value(true))
                    .andExpect(jsonPath("$.data.id").value(product.getId().toString()))
                    .andExpect(jsonPath("$.data.name").value("Test Product For ID"));
        }

        @Test
        @DisplayName("should return product by slug")
        void shouldReturnProductBySlug() throws Exception {
            // Create a test product
            Product product = createTestProduct("Test Product For Slug", "test-product-slug", new BigDecimal("250000"));

            mockMvc.perform(get("/api/v1/products/slug/{slug}", product.getSlug()))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.success").value(true))
                    .andExpect(jsonPath("$.data.slug").value("test-product-slug"));
        }

        @Test
        @DisplayName("should search products by keyword")
        void shouldSearchProductsByKeyword() throws Exception {
            // Create test products
            createTestProduct("Laptop Gaming Pro", "laptop-gaming-pro", new BigDecimal("25000000"));
            createTestProduct("Mouse Gaming", "mouse-gaming", new BigDecimal("500000"));

            mockMvc.perform(get("/api/v1/products/search")
                            .param("keyword", "Gaming")
                            .param("page", "0")
                            .param("size", "10"))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.success").value(true))
                    .andExpect(jsonPath("$.data.content").isArray());
        }

        @Test
        @DisplayName("should return 404 for non-existent product")
        void shouldReturn404ForNonExistentProduct() throws Exception {
            mockMvc.perform(get("/api/v1/products/{id}", UUID.randomUUID()))
                    .andExpect(status().isNotFound());
        }
    }

    @Nested
    @DisplayName("Featured Products Tests")
    class FeaturedProductsTests {

        @Test
        @DisplayName("should return featured products")
        void shouldReturnFeaturedProducts() throws Exception {
            // Create a featured product
            Product product = Product.builder()
                    .name("Featured Product")
                    .slug("featured-product-" + System.currentTimeMillis())
                    .description("A featured product")
                    .price(new BigDecimal("500000"))
                    .originalPrice(new BigDecimal("600000"))
                    .stockQuantity(100)
                    .status(Product.ProductStatus.ACTIVE)
                    .featured(true)
                    .category(testCategory)
                    .build();
            productRepository.save(product);

            mockMvc.perform(get("/api/v1/products/featured")
                            .param("page", "0")
                            .param("size", "10"))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.success").value(true))
                    .andExpect(jsonPath("$.data.content").isArray());
        }
    }

    @Nested
    @DisplayName("Products by Category Tests")
    class ProductsByCategoryTests {

        @Test
        @DisplayName("should return products by category")
        void shouldReturnProductsByCategory() throws Exception {
            // Create a product in the test category
            createTestProduct("Category Product", "category-product", new BigDecimal("300000"));

            mockMvc.perform(get("/api/v1/products/category/{categoryId}", testCategory.getId())
                            .param("page", "0")
                            .param("size", "10"))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.success").value(true))
                    .andExpect(jsonPath("$.data.content").isArray());
        }
    }

    // ==================== Helper Methods ====================

    private Product createTestProduct(String name, String slug, BigDecimal price) {
        // Add timestamp to make slug unique
        String uniqueSlug = slug + "-" + System.currentTimeMillis();

        Product product = Product.builder()
                .name(name)
                .slug(uniqueSlug)
                .description("Test product description")
                .price(price)
                .originalPrice(price.multiply(new BigDecimal("1.2")))
                .stockQuantity(100)
                .status(Product.ProductStatus.ACTIVE)
                .featured(false)
                .category(testCategory)
                .build();
        return productRepository.save(product);
    }
}
