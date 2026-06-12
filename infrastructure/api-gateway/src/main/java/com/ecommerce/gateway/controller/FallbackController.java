package com.ecommerce.gateway.controller;

import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.Map;

/**
 * Fallback controller for circuit breaker failures.
 *
 * Migrated from WebFlux (Mono-based) to MVC (synchronous).
 * With Virtual Threads, this controller handles requests efficiently
 * without blocking the main thread pool.
 */
@Slf4j
@RestController
@RequestMapping("/fallback")
public class FallbackController {

    @GetMapping("/{serviceName}")
    public ResponseEntity<Map<String, Object>> fallback(@PathVariable String serviceName) {
        log.warn("Fallback triggered for service: {}", serviceName);

        Map<String, Object> response = Map.of(
                "success", false,
                "message", String.format("Service '%s' is temporarily unavailable. Please try again later.", serviceName),
                "error", Map.of(
                        "code", "SERVICE_UNAVAILABLE",
                        "description", "The requested service is not responding or circuit breaker is open"
                ),
                "timestamp", Instant.now().toString()
        );

        return ResponseEntity
                .status(HttpStatus.SERVICE_UNAVAILABLE)
                .body(response);
    }

}
