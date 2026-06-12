package com.ecommerce.common.test;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;
import java.util.concurrent.ThreadLocalRandom;

/**
 * Factory class for generating test data.
 * Provides utility methods for creating random test data.
 */
public final class TestDataFactory {

    private TestDataFactory() {
        // Utility class
    }

    /**
     * Generates a random UUID string.
     */
    public static String randomId() {
        return UUID.randomUUID().toString();
    }

    /**
     * Generates a random email address.
     */
    public static String randomEmail() {
        return "test-" + randomId().substring(0, 8) + "@example.com";
    }

    /**
     * Generates a random username.
     */
    public static String randomUsername() {
        return "user-" + randomId().substring(0, 8);
    }

    /**
     * Generates a random phone number.
     */
    public static String randomPhone() {
        return "+1" + ThreadLocalRandom.current().nextLong(1000000000L, 9999999999L);
    }

    /**
     * Generates a random price between min and max.
     */
    public static BigDecimal randomPrice(double min, double max) {
        double price = ThreadLocalRandom.current().nextDouble(min, max);
        return BigDecimal.valueOf(price).setScale(2, java.math.RoundingMode.HALF_UP);
    }

    /**
     * Generates a random quantity between min and max.
     */
    public static int randomQuantity(int min, int max) {
        return ThreadLocalRandom.current().nextInt(min, max + 1);
    }

    /**
     * Generates a random product name.
     */
    public static String randomProductName() {
        String[] adjectives = {"Premium", "Basic", "Pro", "Ultra", "Super", "Deluxe"};
        String[] nouns = {"Widget", "Gadget", "Device", "Tool", "Item", "Product"};
        return adjectives[ThreadLocalRandom.current().nextInt(adjectives.length)]
                + " " + nouns[ThreadLocalRandom.current().nextInt(nouns.length)]
                + " " + randomId().substring(0, 4).toUpperCase();
    }

    /**
     * Generates a random SKU.
     */
    public static String randomSku() {
        return "SKU-" + randomId().substring(0, 8).toUpperCase();
    }

    /**
     * Generates a random timestamp within the last N days.
     */
    public static Instant randomPastTimestamp(int days) {
        long now = Instant.now().toEpochMilli();
        long past = now - (long) days * 24 * 60 * 60 * 1000;
        return Instant.ofEpochMilli(ThreadLocalRandom.current().nextLong(past, now));
    }

    /**
     * Generates a random address.
     */
    public static String randomAddress() {
        int streetNumber = ThreadLocalRandom.current().nextInt(1, 9999);
        String[] streets = {"Main St", "Oak Ave", "Park Blvd", "First St", "Second Ave"};
        String[] cities = {"New York", "Los Angeles", "Chicago", "Houston", "Phoenix"};
        return streetNumber + " " + streets[ThreadLocalRandom.current().nextInt(streets.length)]
                + ", " + cities[ThreadLocalRandom.current().nextInt(cities.length)];
    }
}
