package com.queueless.backend.config;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.JavaMailSenderImpl;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.Properties;

import static org.assertj.core.api.Assertions.assertThat;

class MailConfigTest {

    @Test
    @DisplayName("MailConfig configures Brevo SMTP on port 587 with STARTTLS, auth, and timeouts")
    void configuresBrevoSmtpPort587WithStartTlsAndTimeouts() {
        MailConfig config = new MailConfig();
        ReflectionTestUtils.setField(config, "host", "smtp-relay.brevo.com");
        ReflectionTestUtils.setField(config, "port", 587);
        ReflectionTestUtils.setField(config, "username", "login@smtp-brevo.com");
        ReflectionTestUtils.setField(config, "password", "xsmtpsib-test-key");

        JavaMailSender sender = config.javaMailSender();
        assertThat(sender).isInstanceOf(JavaMailSenderImpl.class);

        JavaMailSenderImpl impl = (JavaMailSenderImpl) sender;
        assertThat(impl.getHost()).isEqualTo("smtp-relay.brevo.com");
        assertThat(impl.getPort()).isEqualTo(587);
        assertThat(impl.getUsername()).isEqualTo("login@smtp-brevo.com");
        assertThat(impl.getPassword()).isEqualTo("xsmtpsib-test-key");
        assertThat(impl.getDefaultEncoding()).isEqualTo("UTF-8");

        Properties props = impl.getJavaMailProperties();
        assertThat(props.getProperty("mail.transport.protocol")).isEqualTo("smtp");
        assertThat(props.getProperty("mail.smtp.auth")).isEqualTo("true");
        assertThat(props.getProperty("mail.smtp.starttls.enable")).isEqualTo("true");
        assertThat(props.getProperty("mail.smtp.starttls.required")).isEqualTo("true");
        assertThat(props.getProperty("mail.smtp.ssl.enable")).isEqualTo("false");
        assertThat(props.getProperty("mail.smtp.ssl.trust")).isEqualTo("smtp-relay.brevo.com");
        assertThat(props.getProperty("mail.smtp.connectiontimeout")).isEqualTo("15000");
        assertThat(props.getProperty("mail.smtp.timeout")).isEqualTo("15000");
        assertThat(props.getProperty("mail.smtp.writetimeout")).isEqualTo("15000");
    }

    @Test
    @DisplayName("MailConfig falls back to smtp-relay.brevo.com:587 when host/port are unset")
    void fallsBackToBrevoDefaults() {
        MailConfig config = new MailConfig();
        ReflectionTestUtils.setField(config, "host", "");
        ReflectionTestUtils.setField(config, "port", 0);
        ReflectionTestUtils.setField(config, "username", "");
        ReflectionTestUtils.setField(config, "password", "");

        JavaMailSenderImpl impl = (JavaMailSenderImpl) config.javaMailSender();
        assertThat(impl.getHost()).isEqualTo("smtp-relay.brevo.com");
        assertThat(impl.getPort()).isEqualTo(587);
        assertThat(impl.getUsername()).isNull();
        assertThat(impl.getPassword()).isNull();
    }
}
