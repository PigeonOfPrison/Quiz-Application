package com.Dolkara.auth_service.cofig;

import io.github.cdimascio.dotenv.Dotenv;
import jakarta.annotation.PostConstruct;
import org.springframework.context.annotation.Configuration;

/**
 * Fallback for runs outside scripts/start-all.ps1 (e.g. from an IDE): copies entries of the
 * repository-root .env into system properties. Real environment variables always win, so the
 * start script's values are never overridden by a stale file.
 */
@Configuration
public class DotenvConfig {

    @PostConstruct
    public void loadEnv() {
        // The working directory is either the repo root or the auth-service folder.
        for (String dir : new String[] {".", ".."}) {
            if (!new java.io.File(dir, ".env").isFile()) continue;
            Dotenv dotenv = Dotenv.configure().directory(dir).ignoreIfMalformed().load();
            dotenv.entries(Dotenv.Filter.DECLARED_IN_ENV_FILE).forEach(entry -> {
                if (System.getenv(entry.getKey()) == null && !entry.getValue().isBlank()) {
                    System.setProperty(entry.getKey(), entry.getValue());
                }
            });
            return;
        }
    }
}
