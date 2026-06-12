# Order Service - Test Plan

## 1. Tổng quan

### 1.1 Phạm vi kiểm thử
- **Service**: order-service
- **Package**: com.ecommerce.order
- **Target Coverage**: >= 80%
- **Current Coverage**: 0% (CHƯA CÓ TEST)

### 1.2 Components cần test

| Component | File | Số methods | Độ ưu tiên |
|-----------|------|------------|------------|
| OrderService | service/OrderService.java | 13 | CRITICAL |
| OrderSagaOrchestrator | saga/OrderSagaOrchestrator.java | 9 | CRITICAL |
| SagaEventConsumer | event/consumer/SagaEventConsumer.java | 4 | HIGH |
| OrderMapper | mapper/OrderMapper.java | ~10 | MEDIUM |
| OrderController | controller/v1/OrderController.java | 10 | HIGH |
| Order Entity | model/entity/Order.java | ~15 | MEDIUM |

### 1.3 Critical Issues phát hiện (cần fix trước khi production)

| Issue | Mức độ | Mô tả |
|-------|--------|-------|
| In-memory saga state | CRITICAL | `ConcurrentHashMap` mất khi restart |
| Order number race condition | HIGH | `Random()` có thể duplicate |
| Không có idempotency | HIGH | Kafka message có thể xử lý duplicate |
| Không có timeout | MEDIUM | Saga step có thể treo vô hạn |
| Không có DLQ | MEDIUM | Failed messages mất |

---

## 2. Unit Tests

### 2.1 OrderServiceTest

**File**: `src/test/java/com/ecommerce/order/service/OrderServiceTest.java`

**Dependencies cần mock**:
- OrderRepository
- OrderMapper
- OrderSagaOrchestrator
- EventPublisher

#### Test Cases:

| Test Case | Method | Scenario | Expected Result |
|-----------|--------|----------|-----------------|
| createOrder_Success | createOrder | Valid request | Order created, saga started |
| createOrder_EmptyItems | createOrder | No items | Validation error |
| createOrder_InvalidAddress | createOrder | Null shipping address | Validation error |
| getOrderById_Found | getOrderById | Existing order | Return OrderDto |
| getOrderById_NotFound | getOrderById | Non-existing UUID | ResourceNotFoundException |
| getOrderByNumber_Found | getOrderByNumber | Valid order number | Return OrderDto |
| getOrderByNumber_NotFound | getOrderByNumber | Invalid order number | ResourceNotFoundException |
| getUserOrders_Success | getUserOrders | User with orders | Return Page<OrderDto> |
| getUserOrders_Empty | getUserOrders | User without orders | Return empty page |
| getUserOrdersByStatus_Success | getUserOrdersByStatus | Valid status | Return filtered orders |
| cancelOrder_Pending | cancelOrder | Status PENDING | Order cancelled |
| cancelOrder_Paid | cancelOrder | Status PAID | Order cancelled |
| cancelOrder_Shipped | cancelOrder | Status SHIPPED | BusinessException |
| cancelOrder_Delivered | cancelOrder | Status DELIVERED | BusinessException |
| cancelOrder_NotFound | cancelOrder | Non-existing order | ResourceNotFoundException |
| updateOrderStatus_ToShipped | updateOrderStatus | PROCESSING -> SHIPPED | shippedAt set |
| updateOrderStatus_ToDelivered | updateOrderStatus | SHIPPED -> DELIVERED | deliveredAt set |
| updateOrderStatus_ToCompleted | updateOrderStatus | DELIVERED -> COMPLETED | Event published |
| updateOrderStatus_ToCancelled | updateOrderStatus | Any -> CANCELLED | Event published |
| getSagaState_Found | getSagaState | Existing saga | Return state |
| getSagaState_NotFound | getSagaState | No saga | Return null |
| getCompletedOrderCount_HasOrders | getCompletedOrderCount | User with completed | Return count |
| getCompletedOrderCount_NoOrders | getCompletedOrderCount | New user | Return 0 |
| getTotalSpent_HasOrders | getTotalSpent | User with orders | Return total |
| getTotalSpent_NoOrders | getTotalSpent | New user | Return ZERO |
| generateOrderNumber_Unique | generateOrderNumber | Called multiple times | All unique |

### 2.2 OrderSagaOrchestratorTest

**File**: `src/test/java/com/ecommerce/order/saga/OrderSagaOrchestratorTest.java`

**Dependencies cần mock**:
- OrderRepository
- EventPublisher
- KafkaTemplate

#### Test Cases:

| Test Case | Method | Scenario | Expected Result |
|-----------|--------|----------|-----------------|
| startSaga_Success | startSaga | Valid order | State created, inventory requested |
| startSaga_StateTracked | startSaga | Start saga | State in map |
| onInventoryReserved_Success | onInventoryReserved | success=true | Payment requested |
| onInventoryReserved_Failed | onInventoryReserved | success=false | Compensation started |
| onInventoryReserved_NoState | onInventoryReserved | No saga state | Log warning, no error |
| onPaymentProcessed_Success | onPaymentProcessed | success=true | Saga completed |
| onPaymentProcessed_Failed | onPaymentProcessed | success=false | Compensation started |
| onPaymentProcessed_NoOrder | onPaymentProcessed | Order deleted | Log error |
| requestNotification_Sent | requestNotification | Valid order | Kafka message sent |
| completeSaga_Success | completeSaga | All steps done | Status COMPLETED, event published |
| compensate_WithPayment | compensate | paymentProcessed=true | Refund requested |
| compensate_WithInventory | compensate | inventoryReserved=true | Release requested |
| compensate_NoState | compensate | No saga state | Log warning |
| compensate_Full | compensate | Both reserved | Both compensated |
| getSagaState_Exists | getSagaState | Valid orderId | Return state |
| getSagaState_NotExists | getSagaState | Invalid orderId | Return null |

### 2.3 SagaEventConsumerTest

**File**: `src/test/java/com/ecommerce/order/event/consumer/SagaEventConsumerTest.java`

**Dependencies cần mock**:
- OrderSagaOrchestrator

#### Test Cases:

| Test Case | Method | Scenario | Expected Result |
|-----------|--------|----------|-----------------|
| onInventoryReserved_Success | onInventoryReservedResponse | success=true | orchestrator.onInventoryReserved called |
| onInventoryReserved_Failed | onInventoryReservedResponse | success=false | orchestrator.onInventoryReserved called |
| onInventoryReserved_InvalidUUID | onInventoryReservedResponse | Bad UUID | Exception handled |
| onPaymentProcessed_Success | onPaymentProcessedResponse | success=true | orchestrator.onPaymentProcessed called |
| onPaymentProcessed_NoPaymentId | onPaymentProcessedResponse | paymentId=null | Handled gracefully |
| onInventoryReleased_Logged | onInventoryReleasedResponse | Any event | Logged only |
| onPaymentRefunded_Logged | onPaymentRefundedResponse | Any event | Logged only |

### 2.4 OrderMapperTest

**File**: `src/test/java/com/ecommerce/order/mapper/OrderMapperTest.java`

#### Test Cases:

| Test Case | Scenario |
|-----------|----------|
| toDto_FullOrder | Order with all fields |
| toDto_MinimalOrder | Order with required fields only |
| toDto_WithItems | Order with multiple items |
| toDto_WithStatusHistory | Order with history |
| toEntity_Address | AddressDto to ShippingAddress |
| toEntity_OrderItem | CreateOrderItemRequest to OrderItem |
| toDto_NullOrder | Null input |

### 2.5 Entity Tests

**File**: `src/test/java/com/ecommerce/order/model/entity/OrderTest.java`

#### Test Cases:

| Test Case | Scenario |
|-----------|----------|
| addItem_SingleItem | Add one item |
| addItem_MultipleItems | Add multiple items |
| calculateTotals_NoDiscount | Basic calculation |
| calculateTotals_WithDiscount | With discount amount |
| calculateTotals_WithShipping | With shipping cost |
| calculateTotals_WithTax | With tax |
| addStatusHistory_FirstStatus | Initial status |
| addStatusHistory_StatusChange | Status transition |
| builder_AllFields | Builder pattern |
| equals_SameId | Equal objects |
| equals_DifferentId | Different objects |

---

## 3. Integration Tests

### 3.1 Repository Integration Tests

**File**: `src/test/java/com/ecommerce/order/repository/OrderRepositoryIntegrationTest.java`

**Setup**: Testcontainers với PostgreSQL

#### Test Cases:

| Test Case | Scenario |
|-----------|----------|
| save_NewOrder | Persist order |
| findById_Existing | Find by UUID |
| findByOrderNumber_Existing | Find by order number |
| findByUserId_Pagination | Paginated results |
| findByUserIdAndStatus_Filtered | Filter by status |
| findByStatus_AllStatuses | Each status |
| countCompletedOrdersByUser_Count | Count query |
| getTotalSpentByUser_Sum | Aggregate query |
| existsByOrderNumber_True | Exists check |
| existsByOrderNumber_False | Not exists |
| cascadeDelete_WithItems | Delete order + items |

### 3.2 Kafka Integration Tests

**File**: `src/test/java/com/ecommerce/order/integration/KafkaIntegrationTest.java`

**Setup**: Testcontainers với Kafka + EmbeddedKafka

#### Test Cases:

| Test Case | Scenario |
|-----------|----------|
| sendInventoryRequest_MessageDelivered | Send to inventory.reserve.request |
| sendPaymentRequest_MessageDelivered | Send to payment.request |
| sendNotificationRequest_MessageDelivered | Send to notification.request |
| receiveInventoryResponse_Success | Consume inventory.reserved.response |
| receiveInventoryResponse_Failed | Consume failed response |
| receivePaymentResponse_Success | Consume payment.processed.response |
| receivePaymentResponse_Failed | Consume failed response |
| fullSagaFlow_HappyPath | End-to-end saga |
| fullSagaFlow_InventoryFailed | Compensation flow |
| fullSagaFlow_PaymentFailed | Compensation with inventory release |

### 3.3 Full Service Integration Tests

**File**: `src/test/java/com/ecommerce/order/integration/OrderServiceIntegrationTest.java`

**Setup**: @SpringBootTest + Testcontainers (PostgreSQL + Kafka)

#### Test Cases:

| Test Case | Scenario |
|-----------|----------|
| createOrder_PersistsToDatabase | Order saved |
| createOrder_StartsSaga | Saga initiated |
| createOrder_PublishesKafka | Message sent |
| cancelOrder_UpdatesStatus | Status changed |
| cancelOrder_TriggersCompensation | Compensation events |
| updateStatus_SavesHistory | History recorded |
| getOrderById_LazyLoading | Items loaded |

---

## 4. API Tests (Controller Tests)

### 4.1 OrderControllerTest

**File**: `src/test/java/com/ecommerce/order/controller/v1/OrderControllerTest.java`

**Setup**: @WebMvcTest + MockMvc + @MockBean

#### Test Cases:

| Test Case | Endpoint | Method | Auth | Expected |
|-----------|----------|--------|------|----------|
| createOrder_Success | POST /api/v1/orders | POST | USER | 201 Created |
| createOrder_NoAuth | POST /api/v1/orders | POST | NONE | 401 Unauthorized |
| createOrder_InvalidBody | POST /api/v1/orders | POST | USER | 400 Bad Request |
| getOrderById_Success | GET /api/v1/orders/{id} | GET | USER | 200 OK |
| getOrderById_NotFound | GET /api/v1/orders/{id} | GET | USER | 404 Not Found |
| getOrderByNumber_Success | GET /api/v1/orders/number/{num} | GET | USER | 200 OK |
| getMyOrders_Success | GET /api/v1/orders/my-orders | GET | USER | 200 OK |
| getMyOrders_Paginated | GET /api/v1/orders/my-orders | GET | USER | Pagination works |
| getMyOrdersByStatus_Success | GET /api/v1/orders/my-orders/status/{s} | GET | USER | 200 OK |
| getOrdersByStatus_Admin | GET /api/v1/orders/status/{s} | GET | ADMIN | 200 OK |
| getOrdersByStatus_User | GET /api/v1/orders/status/{s} | GET | USER | 403 Forbidden |
| cancelOrder_Success | POST /api/v1/orders/{id}/cancel | POST | USER | 200 OK |
| cancelOrder_CustomReason | POST /api/v1/orders/{id}/cancel?reason=X | POST | USER | 200 OK |
| updateOrderStatus_Admin | PATCH /api/v1/orders/{id}/status | PATCH | ADMIN | 200 OK |
| updateOrderStatus_User | PATCH /api/v1/orders/{id}/status | PATCH | USER | 403 Forbidden |
| getSagaState_Admin | GET /api/v1/orders/{id}/saga-state | GET | ADMIN | 200 OK |
| getSagaState_User | GET /api/v1/orders/{id}/saga-state | GET | USER | 403 Forbidden |
| getMyStats_Success | GET /api/v1/orders/my-stats | GET | USER | 200 OK |

---

## 5. Contract Tests

### 5.1 Provider Contract (Order Service as Provider)

**File**: `src/test/java/com/ecommerce/order/contract/OrderProviderContractTest.java`

**Tool**: Spring Cloud Contract

#### Contracts to define:

| Contract | Consumer | Scenario |
|----------|----------|----------|
| getOrderById | api-gateway | Return order by ID |
| createOrder | api-gateway | Create new order |
| orderCreatedEvent | notification-service | Event structure |
| orderCancelledEvent | notification-service | Event structure |

### 5.2 Consumer Contract (Order Service as Consumer)

**File**: `src/test/java/com/ecommerce/order/contract/OrderConsumerContractTest.java`

#### Contracts to verify:

| Contract | Provider | Scenario |
|----------|----------|----------|
| inventoryReservedResponse | inventory-service | Success/failure response |
| paymentProcessedResponse | payment-service | Success/failure response |

---

## 6. Load Tests

### 6.1 k6 Load Test Scripts

**Location**: `src/test/k6/`

#### 6.1.1 Create Order Load Test

**File**: `src/test/k6/create-order-load.js`

```
Scenarios:
- Smoke test: 1 VU, 30s
- Load test: 50 VUs, 5m
- Stress test: 100 VUs, 10m
- Spike test: 0 -> 200 VUs -> 0

Thresholds:
- http_req_duration p(95) < 500ms
- http_req_failed < 1%
- http_reqs > 100/s
```

#### 6.1.2 Get Orders Load Test

**File**: `src/test/k6/get-orders-load.js`

```
Scenarios:
- Read-heavy: 200 VUs, 5m
- Mixed read/write: 80% read, 20% write

Thresholds:
- http_req_duration p(95) < 200ms
- http_req_failed < 0.1%
```

### 6.2 Gatling Simulations (Alternative)

**Location**: `src/test/gatling/`

**File**: `src/test/gatling/OrderServiceSimulation.scala`

```
Scenarios:
- OrderCreation: Ramp to 100 users over 60s
- OrderBrowsing: Constant 200 users for 5m
- MixedWorkload: 70% browse, 20% create, 10% cancel
```

---

## 7. Test Data

### 7.1 Test Fixtures

**Location**: `src/test/resources/fixtures/`

| File | Content |
|------|---------|
| valid-create-order-request.json | Complete valid request |
| minimal-create-order-request.json | Required fields only |
| order-with-multiple-items.json | Order with 5 items |
| invalid-create-order-no-items.json | Invalid - empty items |
| invalid-create-order-no-address.json | Invalid - no shipping address |

### 7.2 SQL Test Data

**File**: `src/test/resources/data.sql`

| Data | Count |
|------|-------|
| Users (mock UUIDs) | 10 |
| Orders (various statuses) | 50 |
| Order Items | 150 |
| Status History | 200 |

---

## 8. Execution Plan

### Phase 1: Unit Tests (Week 1)
1. [ ] Setup test dependencies (JUnit 5, Mockito, AssertJ)
2. [ ] OrderServiceTest - All 25 test cases
3. [ ] OrderSagaOrchestratorTest - All 16 test cases
4. [ ] SagaEventConsumerTest - All 7 test cases
5. [ ] OrderMapperTest - All 7 test cases
6. [ ] Entity tests - All 11 test cases

### Phase 2: Integration Tests (Week 2)
1. [ ] Setup Testcontainers (PostgreSQL, Kafka)
2. [ ] Repository integration tests - All 11 test cases
3. [ ] Kafka integration tests - All 10 test cases
4. [ ] Full service integration tests - All 7 test cases

### Phase 3: API Tests (Week 2)
1. [ ] Setup MockMvc với security config
2. [ ] OrderControllerTest - All 17 test cases

### Phase 4: Contract Tests (Week 3)
1. [ ] Setup Spring Cloud Contract
2. [ ] Provider contracts - 4 contracts
3. [ ] Consumer contracts - 2 contracts

### Phase 5: Load Tests (Week 3)
1. [ ] Setup k6
2. [ ] Write load test scripts
3. [ ] Run baseline tests
4. [ ] Document results

---

## 9. Test Dependencies (pom.xml)

```xml
<!-- Testing -->
<dependency>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-test</artifactId>
    <scope>test</scope>
</dependency>
<dependency>
    <groupId>org.springframework.security</groupId>
    <artifactId>spring-security-test</artifactId>
    <scope>test</scope>
</dependency>
<dependency>
    <groupId>org.springframework.kafka</groupId>
    <artifactId>spring-kafka-test</artifactId>
    <scope>test</scope>
</dependency>

<!-- Testcontainers -->
<dependency>
    <groupId>org.testcontainers</groupId>
    <artifactId>testcontainers</artifactId>
    <scope>test</scope>
</dependency>
<dependency>
    <groupId>org.testcontainers</groupId>
    <artifactId>postgresql</artifactId>
    <scope>test</scope>
</dependency>
<dependency>
    <groupId>org.testcontainers</groupId>
    <artifactId>kafka</artifactId>
    <scope>test</scope>
</dependency>
<dependency>
    <groupId>org.testcontainers</groupId>
    <artifactId>junit-jupiter</artifactId>
    <scope>test</scope>
</dependency>

<!-- Contract Testing -->
<dependency>
    <groupId>org.springframework.cloud</groupId>
    <artifactId>spring-cloud-starter-contract-verifier</artifactId>
    <scope>test</scope>
</dependency>

<!-- Assertions -->
<dependency>
    <groupId>org.assertj</groupId>
    <artifactId>assertj-core</artifactId>
    <scope>test</scope>
</dependency>
```

---

## 10. Coverage Requirements

| Metric | Target | Current |
|--------|--------|---------|
| Line Coverage | >= 80% | 0% |
| Branch Coverage | >= 75% | 0% |
| Method Coverage | >= 85% | 0% |
| Class Coverage | 100% | 0% |

### Excluded from Coverage:
- DTO classes (model/dto/*)
- Configuration classes (config/*)
- Application main class

---

## 11. CI/CD Integration

### GitHub Actions Workflow

```yaml
test:
  runs-on: ubuntu-latest
  services:
    postgres:
      image: postgres:16
    kafka:
      image: confluentinc/cp-kafka:7.5.0
  steps:
    - uses: actions/checkout@v4
    - name: Set up JDK 25
      uses: actions/setup-java@v4
    - name: Run Unit Tests
      run: mvn test -pl services/order-service
    - name: Run Integration Tests
      run: mvn verify -pl services/order-service -P integration
    - name: Upload Coverage
      uses: codecov/codecov-action@v4
```

---

## 12. Notes

### Known Limitations
1. Saga state test có thể flaky do in-memory storage
2. Kafka tests cần Testcontainers (slower)
3. Load tests cần environment riêng

### Future Improvements
1. Migrate saga state to Redis -> test với Redis Testcontainer
2. Add idempotency keys -> test duplicate messages
3. Add timeouts -> test timeout scenarios
4. Add DLQ -> test failed message handling
