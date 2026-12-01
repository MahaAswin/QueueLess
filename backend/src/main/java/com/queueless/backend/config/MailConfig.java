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

    @Value("${spring.mail.host:${MAIL_HOST:smtp.gmail.com}}")
    private String host;

    @Value("${spring.mail.port:${MAIL_PORT:465}}")
    private int port;

    @Value("${spring.mail.username:${MAIL_USERNAME:}}")
    private String username;

    @Value("${spring.mail.password:${MAIL_PASSWORD:}}")
    private String password;

    @Bean
    public JavaMailSender javaMailSender() {
        JavaMailSenderImpl mailSender = new JavaMailSenderImpl();
        String targetHost = (host != null && !host.isBlank()) ? host.trim() : "smtp.gmail.com";
        int targetPort = (port > 0) ? port : 465;

        mailSender.setHost(targetHost);
        mailSender.setPort(targetPort);

        String cleanUsername = (username != null && !username.isBlank()) ? username.trim().toLowerCase() : null;
        String cleanPassword = (password != null && !password.isBlank()) ? password.replace(" ", "").trim() : null;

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
        props.put("mail.smtp.connectiontimeout", "10000");
        props.put("mail.smtp.timeout", "10000");
        props.put("mail.smtp.writetimeout", "10000");

        // Protocol differentiation: Port 465 uses implicit SSL (SMTPS); Port 587 uses STARTTLS
        if (targetPort == 465) {
            props.put("mail.smtp.ssl.enable", "true");
            props.put("mail.smtp.starttls.enable", "false");
            props.put("mail.smtp.starttls.required", "false");
            props.put("mail.smtp.socketFactory.port", "465");
            props.put("mail.smtp.socketFactory.class", "javax.net.ssl.SSLSocketFactory");
            props.put("mail.smtp.socketFactory.fallback", "false");
            log.info("Configured JavaMailSender with implicit SSL (SMTPS) on [{}:{}]", targetHost, targetPort);
        } else {
            props.put("mail.smtp.starttls.enable", "true");
            props.put("mail.smtp.starttls.required", "true");
            props.put("mail.smtp.ssl.enable", "false");
            log.info("Configured JavaMailSender with STARTTLS on [{}:{}]", targetHost, targetPort);
        }

        mailSender.setDefaultEncoding("UTF-8");
        return mailSender;
    }
}
