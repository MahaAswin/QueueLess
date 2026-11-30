package com.queueless.backend;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.List;

@SpringBootApplication
@EnableScheduling
public class BackendApplication {

	public static void main(String[] args) {
		loadDotenvIfPresent();
		SpringApplication.run(BackendApplication.class, args);
	}

	/**
	 * Automatically loads key-value pairs from .env into JVM System properties if running locally
	 * and the variable is not already defined in the OS environment.
	 */
	private static void loadDotenvIfPresent() {
		Path envPath = Paths.get(".env");
		if (!Files.exists(envPath)) {
			envPath = Paths.get("backend", ".env");
		}
		if (Files.exists(envPath)) {
			try {
				List<String> lines = Files.readAllLines(envPath);
				for (String line : lines) {
					line = line.trim();
					if (line.isEmpty() || line.startsWith("#") || !line.contains("=")) {
						continue;
					}
					int eqIndex = line.indexOf('=');
					String key = line.substring(0, eqIndex).trim();
					String value = line.substring(eqIndex + 1).trim();
					if ((value.startsWith("\"") && value.endsWith("\"")) || (value.startsWith("'") && value.endsWith("'"))) {
						value = value.substring(1, value.length() - 1);
					}
					if (!key.isEmpty() && System.getProperty(key) == null && System.getenv(key) == null) {
						System.setProperty(key, value);
					}
				}
			} catch (IOException ignored) {
			}
		}
	}
}
