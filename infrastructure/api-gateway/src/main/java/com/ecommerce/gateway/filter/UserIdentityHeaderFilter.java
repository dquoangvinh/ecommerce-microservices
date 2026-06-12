package com.ecommerce.gateway.filter;

import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.web.servlet.function.ServerRequest;

import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Spring Cloud Gateway MVC before-filter that injects user identity headers into
 * the forwarded {@link ServerRequest} from the JWT in the {@link SecurityContextHolder}.
 *
 * <p>This is the canonical Gateway-Trust pattern for SCG MVC and works for ALL HTTP
 * methods. It is used in addition to the servlet-level
 * {@link AuthenticatedUserHeaderFilter} because the servlet-wrapper approach is
 * known to be bypassed by SCG MVC's HTTP forwarding code path for some request
 * shapes (notably POST with JSON body forwarded to non-Spring backends).</p>
 *
 * <p>Headers injected (only when the user is authenticated):</p>
 * <ul>
 *   <li>{@code X-User-Id} — JWT {@code sub} claim (Keycloak user UUID)</li>
 *   <li>{@code X-User-Email} — {@code email} or {@code preferred_username} claim</li>
 *   <li>{@code X-User-Role} — Spring Security authorities, comma-separated</li>
 * </ul>
 *
 * <p>For unauthenticated requests (public endpoints), the filter is a no-op.</p>
 */
public final class UserIdentityHeaderFilter {

    private static final String HEADER_USER_ID = "X-User-Id";
    private static final String HEADER_USER_ROLE = "X-User-Role";
    private static final String HEADER_USER_EMAIL = "X-User-Email";

    private UserIdentityHeaderFilter() {}

    /**
     * Returns a SCG MVC before-filter function that injects user identity headers
     * from the SecurityContext into the forwarded request.
     */
    public static Function<ServerRequest, ServerRequest> injectUserHeaders() {
        return request -> {
            Authentication auth = SecurityContextHolder.getContext().getAuthentication();
            if (!(auth instanceof JwtAuthenticationToken jwtAuth)) {
                return request;
            }
            Jwt jwt = jwtAuth.getToken();
            ServerRequest.Builder builder = ServerRequest.from(request);

            String subject = jwt.getSubject();
            if (subject != null) {
                builder.header(HEADER_USER_ID, subject);
            }

            String email = jwt.getClaimAsString("email");
            if (email == null) {
                email = jwt.getClaimAsString("preferred_username");
            }
            if (email != null) {
                builder.header(HEADER_USER_EMAIL, email);
            }

            String roles = jwtAuth.getAuthorities().stream()
                    .map(GrantedAuthority::getAuthority)
                    .collect(Collectors.joining(","));
            if (!roles.isEmpty()) {
                builder.header(HEADER_USER_ROLE, roles);
            }

            return builder.build();
        };
    }
}
