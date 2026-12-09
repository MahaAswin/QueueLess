package com.queueless.backend.config;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.extern.slf4j.Slf4j;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.lang.NonNull;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;

/**
 * Logs HTTP method, endpoint URI, response status, and execution duration
 * for production latency diagnostics without recording sensitive payloads or headers.
 */
@Slf4j
@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 10)
public class RequestTimingFilter extends OncePerRequestFilter {

    private static final long SLOW_REQUEST_THRESHOLD_MS = 800L;

    @Override
    protected boolean shouldNotFilter(@NonNull HttpServletRequest request) {
        return "OPTIONS".equalsIgnoreCase(request.getMethod());
    }

    @Override
    protected void doFilterInternal(
            @NonNull HttpServletRequest request,
            @NonNull HttpServletResponse response,
            @NonNull FilterChain filterChain
    ) throws ServletException, IOException {
        long startNanos = System.nanoTime();
        try {
            filterChain.doFilter(request, response);
        } finally {
            long durationMs = (System.nanoTime() - startNanos) / 1_000_000L;
            String method = request.getMethod();
            String path = request.getRequestURI();
            int status = response.getStatus();

            if (durationMs >= SLOW_REQUEST_THRESHOLD_MS) {
                log.warn("[SLOW HTTP] {} {} -> {} ({} ms)", method, path, status, durationMs);
            } else if (!"/api/health".equals(path)) {
                log.info("[HTTP] {} {} -> {} ({} ms)", method, path, status, durationMs);
            }
        }
    }
}
