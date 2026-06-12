package com.ecommerce.user.util;

import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Utility class to parse User-Agent strings and extract device information.
 * Provides basic parsing without external dependencies.
 */
public final class UserAgentParser {

    private UserAgentParser() {
        // Utility class
    }

    /**
     * Result of parsing a User-Agent string.
     */
    public record ParseResult(
        String deviceType,
        String browser,
        String browserVersion,
        String os,
        String osVersion
    ) {}

    // Browser patterns (order matters - check specific before generic)
    private static final Pattern EDGE_PATTERN = Pattern.compile("Edg(?:e|A|iOS)?/(\\d+(?:\\.\\d+)?)");
    private static final Pattern CHROME_PATTERN = Pattern.compile("Chrome/(\\d+(?:\\.\\d+)?)");
    private static final Pattern FIREFOX_PATTERN = Pattern.compile("Firefox/(\\d+(?:\\.\\d+)?)");
    private static final Pattern SAFARI_PATTERN = Pattern.compile("Version/(\\d+(?:\\.\\d+)?).*Safari");
    private static final Pattern OPERA_PATTERN = Pattern.compile("(?:Opera|OPR)/(\\d+(?:\\.\\d+)?)");
    private static final Pattern IE_PATTERN = Pattern.compile("(?:MSIE |rv:)(\\d+(?:\\.\\d+)?)");

    // OS patterns
    private static final Pattern WINDOWS_PATTERN = Pattern.compile("Windows NT (\\d+\\.\\d+)");
    private static final Pattern MAC_PATTERN = Pattern.compile("Mac OS X (\\d+[._]\\d+(?:[._]\\d+)?)");
    private static final Pattern IOS_PATTERN = Pattern.compile("(?:iPhone|iPad|iPod).*OS (\\d+[._]\\d+)");
    private static final Pattern ANDROID_PATTERN = Pattern.compile("Android (\\d+(?:\\.\\d+)?)");
    private static final Pattern LINUX_PATTERN = Pattern.compile("Linux");
    private static final Pattern CHROME_OS_PATTERN = Pattern.compile("CrOS");

    // Device patterns
    private static final Pattern MOBILE_PATTERN = Pattern.compile(
        "Mobile|Android|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Opera Mobi",
        Pattern.CASE_INSENSITIVE
    );
    private static final Pattern TABLET_PATTERN = Pattern.compile(
        "iPad|Android(?!.*Mobile)|Tablet",
        Pattern.CASE_INSENSITIVE
    );

    /**
     * Parse a User-Agent string and extract device information.
     *
     * @param userAgent the User-Agent string to parse
     * @return ParseResult containing device type, browser, and OS information
     */
    public static ParseResult parse(String userAgent) {
        if (userAgent == null || userAgent.isBlank()) {
            return new ParseResult("Unknown", "Unknown", null, "Unknown", null);
        }

        String deviceType = detectDeviceType(userAgent);
        BrowserInfo browser = detectBrowser(userAgent);
        OsInfo os = detectOs(userAgent);

        return new ParseResult(
            deviceType,
            browser.name(),
            browser.version(),
            os.name(),
            os.version()
        );
    }

    /**
     * Get a formatted browser string (e.g., "Chrome 120").
     */
    public static String getBrowserString(String userAgent) {
        BrowserInfo info = detectBrowser(userAgent);
        if (info.version() != null) {
            // Only show major version
            String majorVersion = info.version().split("\\.")[0];
            return info.name() + " " + majorVersion;
        }
        return info.name();
    }

    /**
     * Get a formatted OS string (e.g., "Windows 11").
     */
    public static String getOsString(String userAgent) {
        OsInfo info = detectOs(userAgent);
        if (info.version() != null) {
            return info.name() + " " + formatOsVersion(info.name(), info.version());
        }
        return info.name();
    }

    private record BrowserInfo(String name, String version) {}
    private record OsInfo(String name, String version) {}

    private static String detectDeviceType(String userAgent) {
        if (TABLET_PATTERN.matcher(userAgent).find()) {
            return "Tablet";
        }
        if (MOBILE_PATTERN.matcher(userAgent).find()) {
            return "Mobile";
        }
        return "Desktop";
    }

    private static BrowserInfo detectBrowser(String userAgent) {
        // Check Edge first (contains Chrome in UA)
        Matcher edgeMatcher = EDGE_PATTERN.matcher(userAgent);
        if (edgeMatcher.find()) {
            return new BrowserInfo("Edge", edgeMatcher.group(1));
        }

        // Check Opera (contains Chrome in UA)
        Matcher operaMatcher = OPERA_PATTERN.matcher(userAgent);
        if (operaMatcher.find()) {
            return new BrowserInfo("Opera", operaMatcher.group(1));
        }

        // Check Chrome
        Matcher chromeMatcher = CHROME_PATTERN.matcher(userAgent);
        if (chromeMatcher.find()) {
            return new BrowserInfo("Chrome", chromeMatcher.group(1));
        }

        // Check Firefox
        Matcher firefoxMatcher = FIREFOX_PATTERN.matcher(userAgent);
        if (firefoxMatcher.find()) {
            return new BrowserInfo("Firefox", firefoxMatcher.group(1));
        }

        // Check Safari (after Chrome since Chrome also contains Safari)
        Matcher safariMatcher = SAFARI_PATTERN.matcher(userAgent);
        if (safariMatcher.find()) {
            return new BrowserInfo("Safari", safariMatcher.group(1));
        }

        // Check IE
        Matcher ieMatcher = IE_PATTERN.matcher(userAgent);
        if (ieMatcher.find()) {
            return new BrowserInfo("Internet Explorer", ieMatcher.group(1));
        }

        return new BrowserInfo("Unknown", null);
    }

    private static OsInfo detectOs(String userAgent) {
        // Check iOS first (before Mac since both contain similar strings)
        Matcher iosMatcher = IOS_PATTERN.matcher(userAgent);
        if (iosMatcher.find()) {
            return new OsInfo("iOS", iosMatcher.group(1).replace("_", "."));
        }

        // Check Android
        Matcher androidMatcher = ANDROID_PATTERN.matcher(userAgent);
        if (androidMatcher.find()) {
            return new OsInfo("Android", androidMatcher.group(1));
        }

        // Check Chrome OS
        if (CHROME_OS_PATTERN.matcher(userAgent).find()) {
            return new OsInfo("Chrome OS", null);
        }

        // Check Windows
        Matcher windowsMatcher = WINDOWS_PATTERN.matcher(userAgent);
        if (windowsMatcher.find()) {
            return new OsInfo("Windows", windowsMatcher.group(1));
        }

        // Check macOS
        Matcher macMatcher = MAC_PATTERN.matcher(userAgent);
        if (macMatcher.find()) {
            return new OsInfo("macOS", macMatcher.group(1).replace("_", "."));
        }

        // Check Linux
        if (LINUX_PATTERN.matcher(userAgent).find()) {
            return new OsInfo("Linux", null);
        }

        return new OsInfo("Unknown", null);
    }

    private static String formatOsVersion(String osName, String version) {
        if ("Windows".equals(osName)) {
            // Map Windows NT versions to marketing names
            return switch (version) {
                case "10.0" -> "10/11";
                case "6.3" -> "8.1";
                case "6.2" -> "8";
                case "6.1" -> "7";
                case "6.0" -> "Vista";
                case "5.1", "5.2" -> "XP";
                default -> version;
            };
        }
        return version;
    }
}
