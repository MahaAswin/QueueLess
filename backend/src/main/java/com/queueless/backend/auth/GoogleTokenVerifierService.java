package com.queueless.backend.auth;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.google.api.client.googleapis.auth.oauth2.GoogleIdToken;
import com.google.api.client.googleapis.auth.oauth2.GoogleIdTokenVerifier;
import com.google.api.client.http.javanet.NetHttpTransport;
import com.google.api.client.json.gson.GsonFactory;
import com.queueless.backend.auth.dto.GoogleAuthRequest;
import com.queueless.backend.common.InvalidTokenException;
import jakarta.annotation.PostConstruct;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

@Slf4j
@Service
public class GoogleTokenVerifierService {

    public record VerifiedGoogleUser(String sub, String email, boolean emailVerified, String fullName) {}

    private static final Set<String> VALID_ISSUERS = Set.of(
            "https://accounts.google.com",
            "accounts.google.com"
    );

    @Value("${queueless.oauth.google.web-client-id:}")
    private String webClientId;

    @Value("${queueless.oauth.google.android-client-id:}")
    private String androidClientId;

    @Value("${queueless.oauth.google.client-secret:}")
    private String clientSecret;

    private final ObjectMapper objectMapper = new ObjectMapper();
    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(10))
            .build();

    private final Map<String, Instant> replayCache = new ConcurrentHashMap<>();
    private GoogleIdTokenVerifier verifier;
    private List<String> allowedAudiences = List.of();

    @PostConstruct
    void init() {
        List<String> audiences = new ArrayList<>();
        if (webClientId != null && !webClientId.isBlank()) {
            audiences.add(webClientId.trim());
        }
        if (androidClientId != null && !androidClientId.isBlank()) {
            audiences.add(androidClientId.trim());
        }
        this.allowedAudiences = List.copyOf(audiences);
        this.verifier = new GoogleIdTokenVerifier.Builder(
                new NetHttpTransport(),
                GsonFactory.getDefaultInstance()
        )
                .setAudience(this.allowedAudiences)
                .build();
    }

    public VerifiedGoogleUser verifyRequest(GoogleAuthRequest request) {
        if (allowedAudiences.isEmpty()) {
            throw new IllegalStateException("Google OAuth is not configured on the server.");
        }

        String idToken = request.getIdToken();
        if ((idToken == null || idToken.isBlank()) && request.getCode() != null && !request.getCode().isBlank()) {
            idToken = exchangeAuthorizationCodeForIdToken(
                    request.getCode().trim(),
                    request.getCodeVerifier(),
                    request.getRedirectUri()
            );
        }

        if (idToken == null || idToken.isBlank()) {
            throw new InvalidTokenException("Missing Google ID token or authorization code.");
        }

        return verifyIdToken(idToken.trim());
    }

    public VerifiedGoogleUser verifyIdToken(String rawIdToken) {
        if (allowedAudiences.isEmpty()) {
            throw new IllegalStateException("Google OAuth is not configured on the server.");
        }

        GoogleIdToken googleIdToken;
        try {
            googleIdToken = verifier.verify(rawIdToken);
        } catch (Exception ex) {
            log.warn("Google ID token verification error: {}", ex.getMessage());
            throw new InvalidTokenException("Invalid or malformed Google ID token.");
        }

        if (googleIdToken == null) {
            throw new InvalidTokenException("Google ID token verification failed (invalid signature, audience, or expired token).");
        }

        GoogleIdToken.Payload payload = googleIdToken.getPayload();
        String issuer = payload.getIssuer();
        if (issuer == null || !VALID_ISSUERS.contains(issuer)) {
            throw new InvalidTokenException("Invalid Google token issuer.");
        }

        Object aud = payload.getAudience();
        String audStr = aud != null ? aud.toString() : "";
        if (!allowedAudiences.contains(audStr)) {
            throw new InvalidTokenException("Google token audience is not authorized for QueueLess.");
        }

        Long expSeconds = payload.getExpirationTimeSeconds();
        if (expSeconds == null || Instant.ofEpochSecond(expSeconds).isBefore(Instant.now())) {
            throw new InvalidTokenException("Google ID token has expired.");
        }

        String sub = payload.getSubject();
        String email = payload.getEmail();
        Boolean emailVerified = payload.getEmailVerified();
        if (sub == null || sub.isBlank() || email == null || email.isBlank()) {
            throw new InvalidTokenException("Google ID token is missing required identity claims.");
        }
        if (!Boolean.TRUE.equals(emailVerified)) {
            throw new InvalidTokenException("Your Google account email must be verified before signing in.");
        }

        enforceNoReplay(rawIdToken, expSeconds);

        Object nameObj = payload.get("name");
        String fullName = nameObj != null && !nameObj.toString().isBlank()
                ? nameObj.toString().trim()
                : email.substring(0, email.indexOf('@'));

        return new VerifiedGoogleUser(sub, email.trim().toLowerCase(), true, fullName);
    }

    private String exchangeAuthorizationCodeForIdToken(String code, String codeVerifier, String redirectUri) {
        if (codeVerifier == null || codeVerifier.isBlank() || redirectUri == null || redirectUri.isBlank()) {
            throw new InvalidTokenException("PKCE codeVerifier and redirectUri are required for authorization code exchange.");
        }
        String clientId = (androidClientId != null && !androidClientId.isBlank() && redirectUri.startsWith("com.queueless.app:"))
                ? androidClientId.trim()
                : (webClientId != null ? webClientId.trim() : "");
        if (clientId.isBlank()) {
            throw new IllegalStateException("Google OAuth client ID is not configured.");
        }

        try {
            StringBuilder form = new StringBuilder();
            form.append("grant_type=authorization_code");
            form.append("&code=").append(urlEncode(code));
            form.append("&client_id=").append(urlEncode(clientId));
            form.append("&redirect_uri=").append(urlEncode(redirectUri.trim()));
            form.append("&code_verifier=").append(urlEncode(codeVerifier.trim()));
            if (clientId.equals(webClientId) && clientSecret != null && !clientSecret.isBlank()) {
                form.append("&client_secret=").append(urlEncode(clientSecret.trim()));
            }

            HttpRequest httpRequest = HttpRequest.newBuilder()
                    .uri(URI.create("https://oauth2.googleapis.com/token"))
                    .header("Content-Type", "application/x-www-form-urlencoded")
                    .timeout(Duration.ofSeconds(15))
                    .POST(HttpRequest.BodyPublishers.ofString(form.toString(), StandardCharsets.UTF_8))
                    .build();

            HttpResponse<String> response = httpClient.send(httpRequest, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
            if (response.statusCode() < 200 || response.statusCode() >= 300) {
                log.warn("Google token exchange failed with status={}", response.statusCode());
                throw new InvalidTokenException("Google authorization code exchange failed.");
            }

            JsonNode root = objectMapper.readTree(response.body());
            JsonNode idTokenNode = root.get("id_token");
            if (idTokenNode == null || idTokenNode.asText().isBlank()) {
                throw new InvalidTokenException("Google token response did not include an ID token.");
            }
            return idTokenNode.asText();
        } catch (InvalidTokenException ex) {
            throw ex;
        } catch (Exception ex) {
            log.error("Failed exchanging Google authorization code", ex);
            throw new InvalidTokenException("Unable to verify Google authorization code.");
        }
    }

    private void enforceNoReplay(String rawIdToken, long expSeconds) {
        Instant now = Instant.now();
        if (replayCache.size() > 5000) {
            replayCache.entrySet().removeIf(entry -> entry.getValue().isBefore(now));
        }
        String tokenHash = sha256(rawIdToken);
        Instant previous = replayCache.putIfAbsent(tokenHash, Instant.ofEpochSecond(expSeconds).plusSeconds(60));
        if (previous != null && previous.isAfter(now)) {
            throw new InvalidTokenException("Google sign-in token was already used. Please sign in again.");
        }
    }

    private static String sha256(String value) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(digest.digest(value.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception ex) {
            return Integer.toHexString(value.hashCode());
        }
    }

    private static String urlEncode(String val) {
        return URLEncoder.encode(val, StandardCharsets.UTF_8);
    }
}
