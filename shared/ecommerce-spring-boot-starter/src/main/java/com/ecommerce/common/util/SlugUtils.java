package com.ecommerce.common.util;

import java.text.Normalizer;
import java.util.Locale;
import java.util.regex.Pattern;

/**
 * Utility class for generating URL-friendly slugs from text.
 */
public final class SlugUtils {

    private static final Pattern NONLATIN = Pattern.compile("[^\\w-]");
    private static final Pattern WHITESPACE = Pattern.compile("[\\s]");
    private static final Pattern MULTIPLE_DASHES = Pattern.compile("-+");

    private SlugUtils() {
        // Utility class - no instantiation
    }

    /**
     * Converts a string to a URL-friendly slug.
     *
     * @param input the input string to slugify
     * @return a lowercase, hyphenated slug
     */
    public static String slugify(String input) {
        if (input == null || input.isBlank()) {
            return "";
        }

        // Normalize and remove accents
        String normalized = Normalizer.normalize(input, Normalizer.Form.NFD);

        // Remove non-ASCII characters
        String slug = normalized.replaceAll("[^\\p{ASCII}]", "");

        // Replace whitespace with hyphens
        slug = WHITESPACE.matcher(slug).replaceAll("-");

        // Remove non-latin characters except hyphens
        slug = NONLATIN.matcher(slug).replaceAll("");

        // Replace multiple consecutive dashes with single dash
        slug = MULTIPLE_DASHES.matcher(slug).replaceAll("-");

        // Remove leading/trailing dashes and convert to lowercase
        slug = slug.toLowerCase(Locale.ENGLISH);
        slug = slug.replaceAll("^-+|-+$", "");

        return slug;
    }

    /**
     * Converts a string to a slug with a maximum length.
     *
     * @param input the input string to slugify
     * @param maxLength maximum length of the slug
     * @return a lowercase, hyphenated slug truncated to maxLength
     */
    public static String slugify(String input, int maxLength) {
        String slug = slugify(input);

        if (slug.length() <= maxLength) {
            return slug;
        }

        // Truncate and remove trailing dash if present
        slug = slug.substring(0, maxLength);
        if (slug.endsWith("-")) {
            slug = slug.substring(0, slug.length() - 1);
        }

        return slug;
    }

}
