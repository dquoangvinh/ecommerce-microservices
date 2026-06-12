package com.ecommerce.gateway.filter;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletRequestWrapper;

import java.util.*;

/**
 * Request wrapper that injects custom headers, overriding any client-injected values.
 *
 * <p>Used by both {@link DevUserHeaderFilter} and {@link AuthenticatedUserHeaderFilter}
 * to forward user identity headers ({@code X-User-Id}, {@code X-User-Role},
 * {@code X-User-Email}) to downstream microservices in the Gateway-Trust pattern.</p>
 *
 * <p>Any existing headers with the same name are overridden, preventing
 * external clients from spoofing user identity headers.</p>
 */
class UserHeaderRequestWrapper extends HttpServletRequestWrapper {

    private final Map<String, String> customHeaders;

    UserHeaderRequestWrapper(HttpServletRequest request, Map<String, String> headers) {
        super(request);
        this.customHeaders = headers;
    }

    @Override
    public String getHeader(String name) {
        String customValue = customHeaders.get(name);
        if (customValue != null) {
            return customValue;
        }
        return super.getHeader(name);
    }

    @Override
    public Enumeration<String> getHeaders(String name) {
        String customValue = customHeaders.get(name);
        if (customValue != null) {
            return Collections.enumeration(Collections.singletonList(customValue));
        }
        return super.getHeaders(name);
    }

    @Override
    public Enumeration<String> getHeaderNames() {
        Set<String> headerNames = new LinkedHashSet<>(customHeaders.keySet());
        Enumeration<String> originalNames = super.getHeaderNames();
        while (originalNames.hasMoreElements()) {
            headerNames.add(originalNames.nextElement());
        }
        return Collections.enumeration(headerNames);
    }
}
