package com.ecommerce.cart;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

/**
 * Cart Service - uses Redis only, no database required.
 * JPA/DataSource auto-configuration excluded via application.yml (spring.autoconfigure.exclude).
 */
@SpringBootApplication
public class CartServiceApplication {
    public static void main(String[] args) {
        SpringApplication.run(CartServiceApplication.class, args);
    }
}
