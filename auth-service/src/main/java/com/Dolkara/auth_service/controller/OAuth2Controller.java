package com.Dolkara.auth_service.controller;

import com.Dolkara.auth_service.service.OAuth2Service;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;

import java.net.URI;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.HashMap;
import java.util.Map;

@RestController
@RequestMapping("auth/oauth2")
public class OAuth2Controller {

    private final OAuth2Service oauth2Service;
    private final String frontendUrl;

    @Autowired
    public OAuth2Controller(OAuth2Service oauth2Service,
                            @Value("${app.frontend-url:http://localhost:3000}") String frontendUrl) {
        this.oauth2Service = oauth2Service;
        this.frontendUrl = frontendUrl;
    }

    @GetMapping("/providers")
    public Map<String, String> getAvailableProviders() {
        Map<String, String> providers = new HashMap<>();
        providers.put("google", "/auth/oauth2/google/auth-url");
        providers.put("github", "/auth/oauth2/github/auth-url");
        return providers;
    }

    @GetMapping("/google/callback")
    public ResponseEntity<Void> handleGoogleCallback(@RequestParam("code") String code, @RequestParam(name ="state", defaultValue = "") String state) {
        return redirectToFrontend(oauth2Service.handleCallback(code, "google"));
    }

    @GetMapping("/github/callback")
    public ResponseEntity<Void> handleGithubCallback(@RequestParam("code") String code, @RequestParam(name ="state", defaultValue = "") String state) {
        return redirectToFrontend(oauth2Service.handleCallback(code, "github"));
    }

    // The provider sends the browser here, so answer with a redirect into the frontend
    // instead of a JSON page. The token goes in the URL fragment, which browsers never
    // send to a server, so it stays out of access logs.
    private ResponseEntity<Void> redirectToFrontend(ResponseEntity<Map<String, String>> result) {
        Map<String, String> body = result.getBody() == null ? Map.of() : result.getBody();
        StringBuilder fragment = new StringBuilder();

        if (result.getStatusCode().is2xxSuccessful() && body.get("token") != null) {
            fragment.append("token=").append(encode(body.get("token")))
                    .append("&username=").append(encode(body.getOrDefault("username", "")))
                    .append("&provider=").append(encode(body.getOrDefault("provider", "")));
        } else {
            fragment.append("error=").append(encode(body.getOrDefault("error", "OAuth2 sign-in failed")));
        }

        URI target = URI.create(frontendUrl + "/auth/callback#" + fragment);
        return ResponseEntity.status(HttpStatus.FOUND).location(target).build();
    }

    private static String encode(String value) {
        return URLEncoder.encode(value, StandardCharsets.UTF_8);
    }

    @GetMapping("/google/auth-url")
    public ResponseEntity<Map<String, String>> getGoogleAuthUrl() {
        return oauth2Service.getAuthorizationUrl("google");
    }

    @GetMapping("/github/auth-url")
    public ResponseEntity<Map<String, String>> getGithubAuthUrl() {
        return oauth2Service.getAuthorizationUrl("github");
    }
}
