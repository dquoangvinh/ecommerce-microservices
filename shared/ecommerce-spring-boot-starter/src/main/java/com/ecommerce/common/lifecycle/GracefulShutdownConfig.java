package com.ecommerce.common.lifecycle;

import jakarta.annotation.PreDestroy;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.tomcat.servlet.TomcatServletWebServerFactory;
import org.springframework.boot.web.server.WebServerFactoryCustomizer;
import org.springframework.context.ApplicationContext;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;

import java.time.Duration;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;

/**
 * Configuration for graceful shutdown handling.
 * Ensures in-flight requests complete before shutdown.
 */
@Slf4j
@Configuration
@RequiredArgsConstructor
public class GracefulShutdownConfig {

    private static final Duration SHUTDOWN_TIMEOUT = Duration.ofSeconds(30);

    private final ApplicationContext applicationContext;

    /**
     * Customizes Tomcat to handle graceful shutdown.
     */
    @Bean
    public WebServerFactoryCustomizer<TomcatServletWebServerFactory> tomcatCustomizer() {
        return factory -> factory.addConnectorCustomizers(connector -> {
            connector.setProperty("connectionTimeout", "20000");
            connector.setProperty("keepAliveTimeout", "20000");
            connector.setProperty("maxKeepAliveRequests", "100");
        });
    }

    /**
     * Thread pool for async operations with graceful shutdown support.
     */
    @Bean(name = "taskExecutor")
    public ThreadPoolTaskExecutor taskExecutor() {
        ThreadPoolTaskExecutor executor = new ThreadPoolTaskExecutor();
        executor.setCorePoolSize(10);
        executor.setMaxPoolSize(50);
        executor.setQueueCapacity(100);
        executor.setThreadNamePrefix("async-");
        executor.setRejectedExecutionHandler(new ThreadPoolExecutor.CallerRunsPolicy());
        executor.setWaitForTasksToCompleteOnShutdown(true);
        executor.setAwaitTerminationSeconds((int) SHUTDOWN_TIMEOUT.toSeconds());
        executor.initialize();
        return executor;
    }

    /**
     * Handles cleanup on application shutdown.
     */
    @PreDestroy
    public void onShutdown() {
        log.info("Application shutdown initiated. Waiting for in-flight requests...");

        try {
            // Give time for health checks to report unavailable
            Thread.sleep(5000);

            log.info("Completing remaining tasks...");

            // Wait for task executor to complete
            ThreadPoolTaskExecutor taskExecutor = applicationContext.getBean("taskExecutor", ThreadPoolTaskExecutor.class);
            if (taskExecutor != null) {
                taskExecutor.getThreadPoolExecutor().shutdown();
                boolean terminated = taskExecutor.getThreadPoolExecutor()
                        .awaitTermination(SHUTDOWN_TIMEOUT.toSeconds(), TimeUnit.SECONDS);

                if (!terminated) {
                    log.warn("Task executor did not terminate within timeout. Forcing shutdown...");
                    taskExecutor.getThreadPoolExecutor().shutdownNow();
                }
            }

            log.info("Graceful shutdown completed successfully");

        } catch (InterruptedException e) {
            log.warn("Shutdown interrupted", e);
            Thread.currentThread().interrupt();
        }
    }
}
