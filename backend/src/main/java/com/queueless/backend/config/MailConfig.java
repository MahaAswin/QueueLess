package com.queueless.backend.config;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.JavaMailSenderImpl;

import java.util.Properties;

@Slf4j
@Configuration
public class MailConfig {

    @Value("${spring.mail.host:${BREVO_SMTP_HOST:smtp-relay.brevo.com}}")
    private String host;

    @Value("${spring.mail.port:${BREVO_SMTP_PORT:587}}")
    private int port;

    @Value("${spring.mail.username:${BREVO_SMTP_LOGIN:}}")
    private String username;

    @Value("${spring.mail.password:${BREVO_SMTP_KEY:}}")
    private String password;

    @Bean
    public JavaMailSender javaMailSender() {
        JavaMailSenderImpl mailSender = new JavaMailSenderImpl();
        String targetHost = (host != null && !host.isBlank()) ? host.trim() : "smtp-relay.brevo.com";
        int targetPort = (port > 0) ? port : 587;

        mailSender.setHost(targetHost);
        mailSender.setPort(targetPort);

        String cleanUsername = (username != null && !username.isBlank()) ? username.trim() : null;
        String cleanPassword = (password != null && !password.isBlank()) ? password.trim() : null;

        if (cleanUsername != null) {
            mailSender.setUsername(cleanUsername);
        }
        if (cleanPassword != null) {
            mailSender.setPassword(cleanPassword);
        }

        Properties props = mailSender.getJavaMailProperties();
        props.put("mail.transport.protocol", "smtp");
        props.put("mail.smtp.auth", "true");
        props.put("mail.smtp.ssl.trust", targetHost);
        props.put("mail.smtp.connectiontimeout", "15000");
        props.put("mail.smtp.timeout", "15000");
        props.put("mail.smtp.writetimeout", "15000");

        if (targetPort == 465) {
            props.put("mail.smtp.ssl.enable", "true");
            props.put("mail.smtp.starttls.enable", "false");
            props.put("mail.smtp.starttls.required", "false");
            log.info("Configured Brevo JavaMailSender with implicit SSL on [{}:{}]", targetHost, targetPort);
        } else {
            props.put("mail.smtp.starttls.enable", "true");
            props.put("mail.smtp.starttls.required", "true");
            props.put("mail.smtp.ssl.enable", "false");
            log.info("Configured Brevo JavaMailSender with STARTTLS on [{}:{}]", targetHost, targetPort);
        }

        mailSender.setDefaultEncoding("UTF-8");
        return mailSender;
    }
}
