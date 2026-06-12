package com.ecommerce.gateway.filter;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.extern.slf4j.Slf4j;
import org.slf4j.MDC;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.UUID;

/**
 * Logging filter for Spring Cloud Gateway MVC.
 *
 * Migrated from WebFlux GlobalFilter to Servlet OncePerRequestFilter.
 * With Virtual Threads, this filter runs efficiently without blocking
 * the main thread pool.
 *
 * Features:
 * - Generates or propagates X-Correlation-ID header
 * - Logs incoming requests and outgoing responses
 * - Tracks request duration
 * - Adds correlation ID to MDC for structured logging
 */
@Slf4j
@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
public class LoggingFilter extends OncePerRequestFilter {

    private static final String CORRELATION_ID_HEADER = "X-Correlation-ID";
    private static final String MDC_CORRELATION_ID = "correlationId";

    @Override
    protected void doFilterInternal(HttpServletRequest request,
                                    HttpServletResponse response,
                                    FilterChain filterChain) throws ServletException, IOException {

        long startTime = System.currentTimeMillis();

        // Generate or get correlation ID
        String correlationId = request.getHeader(CORRELATION_ID_HEADER);
        if (correlationId == null || correlationId.isEmpty()) {
            correlationId = UUID.randomUUID().toString();
        }

        // Add correlation ID to MDC for structured logging
        MDC.put(MDC_CORRELATION_ID, correlationId);

        // Add correlation ID to response header
        response.setHeader(CORRELATION_ID_HEADER, correlationId);

        // Log incoming request
        log.info("Incoming request: method={}, path={}, correlationId={}",
                request.getMethod(),
                request.getRequestURI(),
                correlationId);

        try {
            // Continue filter chain (runs on Virtual Thread)
            filterChain.doFilter(request, response);
        } finally {
            // Calculate duration and log response
            long duration = System.currentTimeMillis() - startTime;
            log.info("Outgoing response: status={}, duration={}ms, correlationId={}",
                    response.getStatus(),
                    duration,
                    correlationId);

            // Clean up MDC
            MDC.remove(MDC_CORRELATION_ID);
        }
    }

}
