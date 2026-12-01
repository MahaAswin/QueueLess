package com.queueless.backend.auth;

import com.queueless.backend.common.EmailDeliveryException;
import jakarta.mail.AuthenticationFailedException;
import jakarta.mail.SendFailedException;
import jakarta.mail.internet.MimeMessage;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.MailAuthenticationException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;

import javax.net.ssl.SSLException;
import java.net.ConnectException;
import java.net.SocketTimeoutException;
import java.net.UnknownHostException;
import java.util.Locale;

@Slf4j
@Service
public class EmailService {

    @Autowired(required = false)
    private JavaMailSender mailSender;

    @Value("${spring.mail.host:${BREVO_SMTP_HOST:smtp-relay.brevo.com}}")
    private String smtpHost;

    @Value("${spring.mail.port:${BREVO_SMTP_PORT:587}}")
    private int smtpPort;

    @Value("${spring.mail.username:${BREVO_SMTP_LOGIN:}}")
    private String smtpLogin;

    @Value("${spring.mail.password:${BREVO_SMTP_KEY:}}")
    private String smtpKey;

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
        String subject = "QueueLess Brevo SMTP Diagnostic Test";
        String htmlBody = """
            <!DOCTYPE html>
            <html>
            <head><meta charset="utf-8"><title>QueueLess SMTP Diagnostic</title></head>
            <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background-color: #FAF7F0; padding: 24px;">
              <div style="max-width: 540px; margin: 0 auto; background: #FFFFFF; border-radius: 12px; padding: 32px; border: 1px solid #EADFC8;">
                <h2 style="color: #0F5132; margin-top: 0;">QueueLess Brevo SMTP Connection Verified</h2>
                <p style="color: #374151; font-size: 14.5px; line-height: 1.6;">
                  This is a diagnostic verification email sent from your QueueLess application backend via Brevo SMTP.
                </p>
                <div style="background-color: #ECFDF5; border: 1px solid #A7F3D0; border-radius: 8px; padding: 14px; margin: 20px 0;">
                  <strong style="color: #065F46;">Status: Connection Successful</strong>
                  <p style="color: #047857; margin: 6px 0 0 0; font-size: 13px;">
                    The Brevo SMTP server accepted this transmission and authenticated successfully.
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
     * Send HTML email using Spring Boot JavaMailSender over Brevo SMTP.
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

        String login = smtpLogin != null ? smtpLogin.trim() : "";
        String key = smtpKey != null ? smtpKey.trim() : "";
        String senderEmail = brevoSenderEmail != null ? brevoSenderEmail.trim().toLowerCase(Locale.ROOT) : "";
        String senderDisplayName = (brevoSenderName != null && !brevoSenderName.isBlank())
                ? brevoSenderName.trim()
                : "QueueLess";

        if (mailSender == null || login.isEmpty() || key.isEmpty()) {
            log.error("Email delivery failed: Brevo SMTP credentials are not configured. Set BREVO_SMTP_LOGIN and BREVO_SMTP_KEY.");
            throw new EmailDeliveryException(
                    "Email service is temporarily unconfigured. Please configure BREVO_SMTP_LOGIN and BREVO_SMTP_KEY in the backend environment.");
        }

        if (senderEmail.isEmpty() || !senderEmail.contains("@")) {
            log.error("Email delivery failed: BREVO_SENDER_EMAIL is missing or invalid.");
            throw new EmailDeliveryException(
                    "Email service sender is invalid or unconfigured. Please set a valid BREVO_SENDER_EMAIL.");
        }

        try {
            MimeMessage message = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, true, "UTF-8");

            helper.setFrom(senderEmail, senderDisplayName);
            helper.setTo(cleanRecipient);
            helper.setSubject(subject);
            helper.setText(htmlContent, true);

            mailSender.send(message);
            log.info("Email [{}] accepted by Brevo SMTP ({}:{}) for delivery to [{}]",
                    subject, smtpHost, smtpPort, maskedRecipient);
        } catch (EmailDeliveryException ex) {
            throw ex;
        } catch (Exception ex) {
            log.error("Brevo SMTP failed to dispatch email [{}] to [{}]: {}",
                    subject, maskedRecipient, ex.getClass().getSimpleName());
            throw new EmailDeliveryException(diagnoseSmtpException(ex, senderEmail), ex);
        }
    }

    /**
     * Translate SMTP exceptions into safe, actionable messages without exposing credentials or OTPs.
     */
    private String diagnoseSmtpException(Exception ex, String senderEmail) {
        if (ex instanceof MailAuthenticationException || containsCause(ex, AuthenticationFailedException.class)) {
            return "Brevo SMTP authentication failed. Please verify BREVO_SMTP_LOGIN and BREVO_SMTP_KEY.";
        }

        String combinedMessage = collectExceptionMessages(ex).toLowerCase(Locale.ROOT);

        if (combinedMessage.contains("535") || combinedMessage.contains("authentication failed")
                || combinedMessage.contains("invalid credentials")) {
            return "Brevo SMTP authentication failed. Please verify BREVO_SMTP_LOGIN and BREVO_SMTP_KEY.";
        }

        if (combinedMessage.contains("sender") || combinedMessage.contains("not verified")
                || combinedMessage.contains("from address") || combinedMessage.contains("553")) {
            return "Brevo SMTP rejected the sender address (" + maskEmail(senderEmail)
                    + "). Ensure the sender is verified in Brevo.";
        }

        if (containsCause(ex, SocketTimeoutException.class)
                || combinedMessage.contains("connect timed out")
                || combinedMessage.contains("timed out")
                || combinedMessage.contains("timeout")) {
            return "Brevo SMTP connection timed out for host " + smtpHost + ", port " + smtpPort + ".";
        }

        if (containsCause(ex, SSLException.class)
                || combinedMessage.contains("starttls")
                || combinedMessage.contains("ssl")
                || combinedMessage.contains("tls")
                || combinedMessage.contains("pkix")) {
            return "Brevo SMTP TLS/SSL handshake failed on " + smtpHost + ":" + smtpPort + ".";
        }

        if (containsCause(ex, ConnectException.class)
                || containsCause(ex, UnknownHostException.class)
                || combinedMessage.contains("connection refused")) {
            return "Unable to connect to Brevo SMTP server (" + smtpHost + ":" + smtpPort + ").";
        }

        if (containsCause(ex, SendFailedException.class)
                || combinedMessage.contains("recipient")
                || combinedMessage.contains("550")
                || combinedMessage.contains("551")
                || combinedMessage.contains("552")
                || combinedMessage.contains("554")) {
            return "Brevo SMTP rejected the recipient email address.";
        }

        return "Unable to deliver verification email via Brevo SMTP. Please try again.";
    }

    private boolean containsCause(Throwable ex, Class<? extends Throwable> targetType) {
        Throwable current = ex;
        while (current != null) {
            if (targetType.isInstance(current)) {
                return true;
            }
            if (current.getCause() == current) {
                break;
            }
            current = current.getCause();
        }
        return false;
    }

    private String collectExceptionMessages(Throwable ex) {
        StringBuilder sb = new StringBuilder();
        Throwable current = ex;
        while (current != null) {
            if (current.getMessage() != null && !current.getMessage().isBlank()) {
                if (sb.length() > 0) {
                    sb.append(" | ");
                }
                sb.append(current.getMessage());
            }
            if (current.getCause() == current) {
                break;
            }
            current = current.getCause();
        }
        return sb.toString();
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
