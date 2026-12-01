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
    @DisplayName("Default MailConfig configures Gmail SMTP on port 465 with implicit SSL and STARTTLS disabled")
    void configuresGmailSmtpPort465WithSslAndTimeouts() {
        MailConfig config = new MailConfig();
        ReflectionTestUtils.setField(config, "host", "smtp.gmail.com");
        ReflectionTestUtils.setField(config, "port", 465);
        ReflectionTestUtils.setField(config, "username", "Owner@Gmail.com");
        ReflectionTestUtils.setField(config, "password", "abcd efgh ijkl mnop");

        JavaMailSender sender = config.javaMailSender();
        assertThat(sender).isInstanceOf(JavaMailSenderImpl.class);

        JavaMailSenderImpl impl = (JavaMailSenderImpl) sender;
        assertThat(impl.getHost()).isEqualTo("smtp.gmail.com");
        assertThat(impl.getPort()).isEqualTo(465);
        assertThat(impl.getUsername()).isEqualTo("owner@gmail.com");
        assertThat(impl.getPassword()).isEqualTo("abcdefghijklmnop");
        assertThat(impl.getDefaultEncoding()).isEqualTo("UTF-8");

        Properties props = impl.getJavaMailProperties();
        assertThat(props.getProperty("mail.transport.protocol")).isEqualTo("smtp");
        assertThat(props.getProperty("mail.smtp.auth")).isEqualTo("true");
        assertThat(props.getProperty("mail.smtp.ssl.enable")).isEqualTo("true");
        assertThat(props.getProperty("mail.smtp.starttls.enable")).isEqualTo("false");
        assertThat(props.getProperty("mail.smtp.starttls.required")).isEqualTo("false");
        assertThat(props.getProperty("mail.smtp.ssl.trust")).isEqualTo("smtp.gmail.com");
        assertThat(props.getProperty("mail.smtp.socketFactory.port")).isEqualTo("465");
        assertThat(props.getProperty("mail.smtp.socketFactory.class")).isEqualTo("javax.net.ssl.SSLSocketFactory");
        assertThat(props.getProperty("mail.smtp.socketFactory.fallback")).isEqualTo("false");
        assertThat(props.getProperty("mail.smtp.connectiontimeout")).isEqualTo("10000");
        assertThat(props.getProperty("mail.smtp.timeout")).isEqualTo("10000");
        assertThat(props.getProperty("mail.smtp.writetimeout")).isEqualTo("10000");
    }

    @Test
    @DisplayName("MailConfig falls back to port 465 when configured port is non-positive")
    void fallsBackToPort465WhenPortNonPositive() {
        MailConfig config = new MailConfig();
        ReflectionTestUtils.setField(config, "host", "");
        ReflectionTestUtils.setField(config, "port", 0);
        ReflectionTestUtils.setField(config, "username", "");
        ReflectionTestUtils.setField(config, "password", "");

        JavaMailSenderImpl impl = (JavaMailSenderImpl) config.javaMailSender();
        assertThat(impl.getHost()).isEqualTo("smtp.gmail.com");
        assertThat(impl.getPort()).isEqualTo(465);
        assertThat(impl.getJavaMailProperties().getProperty("mail.smtp.ssl.enable")).isEqualTo("true");
        assertThat(impl.getJavaMailProperties().getProperty("mail.smtp.starttls.enable")).isEqualTo("false");
    }
}
