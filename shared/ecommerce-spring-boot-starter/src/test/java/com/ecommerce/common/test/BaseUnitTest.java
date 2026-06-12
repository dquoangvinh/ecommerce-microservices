package com.ecommerce.common.test;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.junit.jupiter.MockitoExtension;

/**
 * Base class for unit tests.
 * Provides common setup and utilities for unit testing.
 *
 * <p>Usage:
 * <pre>
 * class MyServiceTest extends BaseUnitTest {
 *     @Mock
 *     private MyRepository repository;
 *
 *     @InjectMocks
 *     private MyService service;
 *
 *     @Test
 *     void shouldDoSomething() {
 *         // test logic
 *     }
 * }
 * </pre>
 */
@ExtendWith(MockitoExtension.class)
public abstract class BaseUnitTest {

    @BeforeEach
    void setUpBase() {
        // Common setup for all unit tests
    }
}
