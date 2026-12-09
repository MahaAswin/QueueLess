package com.queueless.backend.auth;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.queueless.backend.common.EmailDeliveryException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.net.ConnectException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.net.http.HttpTimeoutException;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Pattern;

@Slf4j
@Service
public class EmailService {

    private static final String DEFAULT_BREVO_API_URL = "https://api.brevo.com/v3/smtp/email";
    private static final Duration CONNECT_TIMEOUT = Duration.ofSeconds(15);
    private static final Duration REQUEST_TIMEOUT = Duration.ofSeconds(30);
    private static final Pattern SECRET_TOKEN_PATTERN = Pattern.compile("(xsmtpsib|xkeysib)-[A-Za-z0-9\\-_]+");

    private final ObjectMapper objectMapper = new ObjectMapper();
    private HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(CONNECT_TIMEOUT)
            .build();

    @Value("${queueless.mail.brevo.api-url:https://api.brevo.com/v3/smtp/email}")
    private String brevoApiUrl;

    @Value("${queueless.mail.brevo.api-key:${BREVO_API_KEY:}}")
    private String brevoApiKey;

    @Value("${queueless.mail.brevo.sender-email:${BREVO_SENDER_EMAIL:queueless-contact@gmail.com}}")
    private String brevoSenderEmail;

    @Value("${queueless.mail.brevo.sender-name:${BREVO_SENDER_NAME:QueueLess}}")
    private String brevoSenderName;

    @Value("${queueless.mail.mock-mode:false}")
    private boolean mockMode;

    /**
     * Send Customer Login OTP Verification Email
     */
    public void sendCustomerLoginOtp(String toEmail, String otp) {
        String subject = "Verify your QueueLess account";
        String htmlBody = buildCustomerLoginEmailTemplate(otp);
        sendHtmlEmail(toEmail, subject, htmlBody);
    }

    /**
     * Send Shop Owner Login or Registration OTP Verification Email
     */
    public void sendShopOwnerOtp(String toEmail, String otp, boolean isRegistration) {
        String subject = "Verify your QueueLess shop registration";
        String htmlBody = buildShopOwnerEmailTemplate(otp, isRegistration);
        sendHtmlEmail(toEmail, subject, htmlBody);
    }

    /**
     * Diagnostic Test Email (Admin-only, no OTP generated or included)
     */
    public void sendDiagnosticTestEmail(String toEmail) {
        String subject = "QueueLess Brevo HTTPS API Diagnostic Test";
        String htmlBody = """
            <!DOCTYPE html>
            <html>
            <head><meta charset="utf-8"><title>QueueLess Email Diagnostic</title></head>
            <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background-color: #FAF7F0; padding: 24px;">
              <div style="max-width: 540px; margin: 0 auto; background: #FFFFFF; border-radius: 12px; padding: 32px; border: 1px solid #EADFC8;">
                <h2 style="color: #0F5132; margin-top: 0;">QueueLess Email Delivery Verified</h2>
                <p style="color: #374151; font-size: 14.5px; line-height: 1.6;">
                  This is a diagnostic verification email sent from your QueueLess application backend via Brevo's HTTPS Transactional Email API.
                </p>
                <div style="background-color: #ECFDF5; border: 1px solid #A7F3D0; border-radius: 8px; padding: 14px; margin: 20px 0;">
                  <strong style="color: #065F46;">Status: Connection Successful</strong>
                  <p style="color: #047857; margin: 6px 0 0 0; font-size: 13px;">
                    The Brevo HTTPS API accepted this transmission and queued it for delivery.
                  </p>
                </div>
                <p style="color: #6B7280; font-size: 12px; margin-bottom: 0;">
                  Timestamp: %s UTC
                </p>
              </div>
            </body>
            </html>
            """.formatted(java.time.Instant.now().toString());

        sendHtmlEmail(toEmail, subject, htmlBody);
    }

    /**
     * Send HTML email using Brevo Transactional Email REST API over HTTPS (port 443).
     */
    private void sendHtmlEmail(String toEmail, String subject, String htmlContent) {
        String cleanRecipient = toEmail != null ? toEmail.trim().toLowerCase(Locale.ROOT) : "";
        String maskedRecipient = maskEmail(cleanRecipient);

        if (cleanRecipient.isEmpty()) {
            throw new EmailDeliveryException("Recipient email address cannot be empty.");
        }

        if (mockMode) {
            log.info("[MOCK MAIL] Mock email delivery to [{}] with subject [{}]", maskedRecipient, subject);
            return;
        }

        String apiKey = brevoApiKey != null ? brevoApiKey.trim() : "";
        String senderEmail = brevoSenderEmail != null ? brevoSenderEmail.trim().toLowerCase(Locale.ROOT) : "";
        String senderDisplayName = (brevoSenderName != null && !brevoSenderName.isBlank())
                ? brevoSenderName.trim()
                : "QueueLess";

        if (apiKey.isEmpty() || senderEmail.isEmpty() || !senderEmail.contains("@")) {
            log.error("Email delivery failed: Brevo HTTPS API is not configured. Set BREVO_API_KEY and BREVO_SENDER_EMAIL.");
            throw new EmailDeliveryException(
                    "Email service is temporarily unconfigured. Please configure BREVO_API_KEY and BREVO_SENDER_EMAIL in the backend environment.");
        }

        if (apiKey.startsWith("xsmtpsib-")) {
            log.error("Email delivery failed: BREVO_API_KEY is an SMTP key (xsmtpsib-*); a Brevo v3 REST API key (xkeysib-*) is required.");
            throw new EmailDeliveryException(
                    "Email provider authentication failed: BREVO_API_KEY must be a Brevo v3 REST API key (xkeysib-...), not an SMTP key.");
        }

        String endpoint = (brevoApiUrl != null && !brevoApiUrl.isBlank())
                ? brevoApiUrl.trim()
                : DEFAULT_BREVO_API_URL;

        try {
            Map<String, Object> payload = new LinkedHashMap<>();
            payload.put("sender", Map.of(
                    "name", senderDisplayName,
                    "email", senderEmail
            ));
            payload.put("to", List.of(Map.of("email", cleanRecipient)));
            payload.put("subject", subject);
            payload.put("htmlContent", htmlContent);

            String jsonBody = objectMapper.writeValueAsString(payload);

            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(endpoint))
                    .header("api-key", apiKey)
                    .header("Content-Type", "application/json")
                    .header("Accept", "application/json")
                    .timeout(REQUEST_TIMEOUT)
                    .POST(HttpRequest.BodyPublishers.ofString(jsonBody, StandardCharsets.UTF_8))
                    .build();

            long startNanos = System.nanoTime();
            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
            long brevoDurationMs = (System.nanoTime() - startNanos) / 1_000_000L;
            int status = response.statusCode();

            if (status >= 200 && status < 300) {
                String messageId = extractMessageId(response.body());
                log.info("Email [{}] accepted by Brevo HTTPS API (status={}, messageId={}, durationMs={}) for delivery to [{}]",
                        subject, status, messageId != null ? messageId : "n/a", brevoDurationMs, maskedRecipient);
                return;
            }

            String safeProviderReason = sanitizeSensitiveData(
                    extractSafeBrevoError(response.body()), apiKey, cleanRecipient, senderEmail);
            log.error("Brevo HTTPS API rejected email [{}] to [{}]: status={}, durationMs={}, reason={}",
                    subject, maskedRecipient, status, brevoDurationMs, safeProviderReason);
            throw new EmailDeliveryException(buildProviderErrorMessage(status, safeProviderReason));
        } catch (EmailDeliveryException ex) {
            throw ex;
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            log.error("Interrupted while dispatching email [{}] to [{}] via Brevo HTTPS API",
                    subject, maskedRecipient, ex);
            throw new EmailDeliveryException("Email delivery was interrupted. Please try again.", ex);
        } catch (HttpTimeoutException ex) {
            log.error("Brevo HTTPS API request timed out for email [{}] to [{}]: {}",
                    subject, maskedRecipient, sanitizeSensitiveData(ex.getMessage(), apiKey, cleanRecipient, senderEmail), ex);
            throw new EmailDeliveryException("Email provider request timed out. Please try again.", ex);
        } catch (ConnectException ex) {
            log.error("Failed to connect to Brevo HTTPS API for email [{}] to [{}]: {}",
                    subject, maskedRecipient, sanitizeSensitiveData(ex.getMessage(), apiKey, cleanRecipient, senderEmail), ex);
            throw new EmailDeliveryException("Unable to connect to email provider. Please try again.", ex);
        } catch (IOException ex) {
            log.error("I/O error while dispatching email [{}] to [{}] via Brevo HTTPS API: {}",
                    subject, maskedRecipient, sanitizeSensitiveData(ex.getMessage(), apiKey, cleanRecipient, senderEmail), ex);
            throw new EmailDeliveryException("Unable to communicate with email provider. Please try again.", ex);
        } catch (Exception ex) {
            log.error("Unexpected error while dispatching email [{}] to [{}] via Brevo HTTPS API: {}",
                    subject, maskedRecipient, ex.getClass().getName(), ex);
            throw new EmailDeliveryException("Unable to deliver verification email. Please try again.", ex);
        }
    }

    private String extractMessageId(String responseBody) {
        if (responseBody == null || responseBody.isBlank()) {
            return null;
        }
        try {
            JsonNode root = objectMapper.readTree(responseBody);
            if (root.hasNonNull("messageId")) {
                return root.get("messageId").asText();
            }
        } catch (Exception ignored) {
            // Non-JSON or unexpected response shape; ignore safely
        }
        return null;
    }

    private String extractSafeBrevoError(String responseBody) {
        if (responseBody == null || responseBody.isBlank()) {
            return "No details provided";
        }
        try {
            JsonNode root = objectMapper.readTree(responseBody);
            String code = root.hasNonNull("code") ? root.get("code").asText() : "";
            String message = root.hasNonNull("message") ? root.get("message").asText() : "";
            if (!code.isBlank() && !message.isBlank()) {
                return code + ": " + message;
            }
            if (!message.isBlank()) {
                return message;
            }
            if (!code.isBlank()) {
                return code;
            }
        } catch (Exception ignored) {
            // Fall through to truncated raw summary
        }
        String trimmed = responseBody.trim();
        return trimmed.length() > 200 ? trimmed.substring(0, 200) + "..." : trimmed;
    }

    private String buildProviderErrorMessage(int status, String safeProviderReason) {
        if (status == 401 || status == 403) {
            return "Email provider authentication failed. Please verify BREVO_API_KEY configuration.";
        }
        if (status == 429) {
            return "Email provider rate limit exceeded. Please wait a moment and try again.";
        }
        if (status >= 500) {
            return "Email provider is temporarily unavailable (HTTP " + status + "). Please try again later.";
        }
        return "Email provider rejected the request (HTTP " + status + "): " + safeProviderReason;
    }

    private String sanitizeSensitiveData(
            String text,
            String apiKey,
            String recipientEmail,
            String senderEmail
    ) {
        if (text == null || text.isBlank()) {
            return "";
        }
        String sanitized = text;
        if (apiKey != null && !apiKey.isBlank()) {
            sanitized = sanitized.replace(apiKey, "[REDACTED_KEY]");
        }
        if (recipientEmail != null && !recipientEmail.isBlank()) {
            sanitized = sanitized.replace(recipientEmail, maskEmail(recipientEmail));
        }
        if (senderEmail != null && !senderEmail.isBlank()) {
            sanitized = sanitized.replace(senderEmail, maskEmail(senderEmail));
        }
        return SECRET_TOKEN_PATTERN.matcher(sanitized).replaceAll("$1-[REDACTED]");
    }

    /**
     * Mask email for secure logging and display (e.g., "m***o@gmail.com")
     */
    public static String maskEmail(String email) {
        if (email == null || !email.contains("@")) {
            return "***";
        }
        String[] parts = email.split("@", 2);
        String name = parts[0];
        String domain = parts[1];

        if (name.length() <= 2) {
            return name.charAt(0) + "***@" + domain;
        }
        return name.charAt(0) + "***" + name.charAt(name.length() - 1) + "@" + domain;
    }

    /**
     * Customer Email HTML Template
     */
    private String buildCustomerLoginEmailTemplate(String otp) {
        String template = """
            <!DOCTYPE html>
            <html>
            <head>
              <meta charset="utf-8">
              <meta name="viewport" content="width=device-width, initial-scale=1.0">
              <title>Verify your QueueLess account</title>
            </head>
            <body style="margin: 0; padding: 0; background-color: #FAF7F0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
              <table border="0" cellpadding="0" cellspacing="0" width="100%" style="table-layout: fixed;">
                <tr>
                  <td align="center" style="padding: 40px 16px;">
                    <table border="0" cellpadding="0" cellspacing="0" width="100%" style="max-width: 560px; background-color: #FFFFFF; border-radius: 16px; border: 1px solid #EADFC8; box-shadow: 0 4px 16px rgba(0,0,0,0.06); overflow: hidden;">
                      <!-- Header -->
                      <tr>
                        <td align="center" style="background: linear-gradient(135deg, #0F5132 0%, #16A34A 100%); padding: 32px 24px;">
                          <h1 style="margin: 0; color: #FFFFFF; font-size: 24px; font-weight: 800; letter-spacing: -0.5px;">QueueLess</h1>
                          <p style="margin: 6px 0 0 0; color: rgba(255, 255, 255, 0.9); font-size: 13px; text-transform: uppercase; letter-spacing: 1.5px; font-weight: 600;">Express Pickup & Local Commerce</p>
                        </td>
                      </tr>
                      <!-- Content -->
                      <tr>
                        <td style="padding: 36px 32px;">
                          <h2 style="margin: 0 0 12px 0; color: #111827; font-size: 20px; font-weight: 700;">Verify Your Email Address</h2>
                          <p style="margin: 0 0 20px 0; color: #4B5563; font-size: 14.5px; line-height: 1.6;">
                            Welcome back to QueueLess! Use the 6-digit verification code below to verify your email address and securely complete your sign-in.
                          </p>
                          <!-- OTP Box -->
                          <div style="background-color: #F0FDF4; border: 2px dashed #16A34A; border-radius: 12px; padding: 22px; text-align: center; margin: 28px 0;">
                            <div style="font-size: 36px; font-weight: 800; letter-spacing: 8px; color: #0F5132; font-family: monospace;">{{OTP}}</div>
                            <p style="margin: 8px 0 0 0; color: #166534; font-size: 13px; font-weight: 600;">
                              Valid for <strong>5 minutes</strong> • Single use
                            </p>
                          </div>
                          <p style="margin: 0 0 16px 0; color: #6B7280; font-size: 13px; line-height: 1.5;">
                            If you did not initiate this request, someone may have entered your email address by mistake. Your account remains secure and no further action is required.
                          </p>
                        </td>
                      </tr>
                      <!-- Footer -->
                      <tr>
                        <td style="background-color: #FAF7F0; border-top: 1px solid #EADFC8; padding: 20px 32px; text-align: center;">
                          <p style="margin: 0; color: #9CA3AF; font-size: 12px;">
                            © {{YEAR}} QueueLess Inc. All rights reserved. • Zero-Wait Express Pickup
                          </p>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
            </body>
            </html>
            """;

        return template
                .replace("{{OTP}}", otp)
                .replace("{{YEAR}}", String.valueOf(java.time.Year.now().getValue()));
    }

    /**
     * Shop Owner Email HTML Template (Explicitly notes that verification does not mean approval)
     */
    private String buildShopOwnerEmailTemplate(String otp, boolean isRegistration) {
        String headline = isRegistration ? "Verify Your Shop Registration" : "Verify Shop Owner Login";
        String intro = isRegistration
            ? "Thank you for registering your retail outlet or restaurant on QueueLess! Please verify your owner email address to continue your shop registration application."
            : "Welcome back, Store Partner! Use the 6-digit verification code below to confirm your shop owner identity and access your store account.";

        String template = """
            <!DOCTYPE html>
            <html>
            <head>
              <meta charset="utf-8">
              <meta name="viewport" content="width=device-width, initial-scale=1.0">
              <title>Verify your QueueLess shop registration</title>
            </head>
            <body style="margin: 0; padding: 0; background-color: #FAF7F0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
              <table border="0" cellpadding="0" cellspacing="0" width="100%" style="table-layout: fixed;">
                <tr>
                  <td align="center" style="padding: 40px 16px;">
                    <table border="0" cellpadding="0" cellspacing="0" width="100%" style="max-width: 580px; background-color: #FFFFFF; border-radius: 16px; border: 1px solid #EADFC8; box-shadow: 0 4px 16px rgba(0,0,0,0.06); overflow: hidden;">
                      <!-- Header -->
                      <tr>
                        <td align="center" style="background: linear-gradient(135deg, #0F5132 0%, #15803D 100%); padding: 32px 24px;">
                          <div style="display: inline-block; background-color: rgba(255,255,255,0.15); padding: 4px 12px; border-radius: 20px; color: #FFFFFF; font-size: 11.5px; font-weight: 700; text-transform: uppercase; letter-spacing: 1px; margin-bottom: 8px;">
                            🏪 Merchant & Store Partner Portal
                          </div>
                          <h1 style="margin: 0; color: #FFFFFF; font-size: 24px; font-weight: 800; letter-spacing: -0.5px;">QueueLess Partner</h1>
                        </td>
                      </tr>
                      <!-- Content -->
                      <tr>
                        <td style="padding: 36px 32px;">
                          <h2 style="margin: 0 0 12px 0; color: #111827; font-size: 20px; font-weight: 700;">{{HEADLINE}}</h2>
                          <p style="margin: 0 0 20px 0; color: #4B5563; font-size: 14.5px; line-height: 1.6;">
                            {{INTRO}}
                          </p>
                          <!-- OTP Box -->
                          <div style="background-color: #FAF7F0; border: 2px dashed #0F5132; border-radius: 12px; padding: 22px; text-align: center; margin: 24px 0;">
                            <div style="font-size: 36px; font-weight: 800; letter-spacing: 8px; color: #0F5132; font-family: monospace;">{{OTP}}</div>
                            <p style="margin: 8px 0 0 0; color: #0F5132; font-size: 13px; font-weight: 600;">
                              Valid for <strong>5 minutes</strong> • Confidential Code
                            </p>
                          </div>

                          <!-- MANDATORY APPROVAL DISCLAIMER BOX -->
                          <div style="background-color: #FEF3C7; border-left: 4px solid #D97706; padding: 16px 20px; border-radius: 8px; margin: 28px 0;">
                            <div style="font-size: 14px; font-weight: 800; color: #92400E; display: flex; align-items: center; gap: 6px;">
                              ⚠️ Important Store Approval Notice
                            </div>
                            <p style="margin: 8px 0 0 0; color: #78350F; font-size: 13px; line-height: 1.55;">
                              Completing email verification <strong>does not automatically approve or activate your store outlet</strong>. 
                              After verifying your email and submitting your mandatory registration documents (Aadhaar, PAN, and counter coordinates), 
                              our compliance team will review your application. Your store will become active only after official admin verification.
                            </p>
                          </div>

                          <p style="margin: 0; color: #6B7280; font-size: 13px; line-height: 1.5;">
                            Need assistance with your partner onboarding? Please reach out to our Partner Support desk at support@queueless.com.
                          </p>
                        </td>
                      </tr>
                      <!-- Footer -->
                      <tr>
                        <td style="background-color: #FAF7F0; border-top: 1px solid #EADFC8; padding: 20px 32px; text-align: center;">
                          <p style="margin: 0; color: #9CA3AF; font-size: 12px;">
                            © {{YEAR}} QueueLess Merchant Services • Secure Counter Management
                          </p>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
            </body>
            </html>
            """;

        return template
                .replace("{{HEADLINE}}", headline)
                .replace("{{INTRO}}", intro)
                .replace("{{OTP}}", otp)
                .replace("{{YEAR}}", String.valueOf(java.time.Year.now().getValue()));
    }
}
