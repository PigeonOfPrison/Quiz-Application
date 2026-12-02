package com.Dolkara.auth_service.controller;

import com.Dolkara.auth_service.entity.Credentials;
import com.Dolkara.auth_service.entity.Users;
import com.Dolkara.auth_service.service.RegistrationService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("auth")
public class RegistrationController {

    private final RegistrationService regService;

    @Autowired
    public RegistrationController(RegistrationService regService) {
        this.regService = regService;
    }

    @PostMapping("register")
    public ResponseEntity<Map<String, Object>> register(@RequestBody Credentials cred) {
        if (cred.getUsername() == null || cred.getUsername().isBlank()
                || cred.getPassword() == null || cred.getPassword().isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("error", "Username and password are required"));
        }
        if (regService.usernameTaken(cred.getUsername())) {
            return ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of("error", "Username already taken"));
        }

        Users user = regService.register(cred);
        // Never send the password hash or role objects back to the client
        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of(
                "id", user.getId(),
                "username", user.getUsername(),
                "email", user.getEmail() == null ? "" : user.getEmail()));
    }

    @PostMapping("login")
    public ResponseEntity<Map<String, String>> login(@RequestBody Credentials cred) {
        return regService.verify(cred);
    }

    @PostMapping("userdata")
    public ResponseEntity<Map<String, String>> userdata(HttpServletRequest req) {
        String token = req.getHeader("Authorization");

        if(token != null && token.startsWith("Bearer ")) token = token.substring(7);
        else return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Bearer Token not Provided with Correct Header"));


        return regService.getUserData(token);
    }
}
