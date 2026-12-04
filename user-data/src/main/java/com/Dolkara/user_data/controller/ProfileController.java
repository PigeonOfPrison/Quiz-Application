package com.Dolkara.user_data.controller;

import com.Dolkara.user_data.dao.UserProfileRepo;
import com.Dolkara.user_data.model.ProfileRequest;
import com.Dolkara.user_data.model.ProfileResponse;
import com.Dolkara.user_data.model.ThemeRequest;
import com.Dolkara.user_data.model.UserProfile;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

/**
 * The caller is identified only by the X-User-* headers the gateway's JwtFilter
 * adds after verifying the token, so a user can only ever read or edit their own row.
 */
@RestController
@RequestMapping("user")
public class ProfileController {

    private final UserProfileRepo repo;

    public ProfileController(UserProfileRepo repo) {
        this.repo = repo;
    }

    @GetMapping("profile")
    public ResponseEntity<?> getProfile(@RequestHeader(value = "X-User-ID", required = false) String userId,
                                        @RequestHeader(value = "X-User-Name", required = false) String username,
                                        @RequestHeader(value = "X-User-Email", required = false) String email) {
        Long id = parseId(userId);
        if (id == null) return unauthorized();

        // A user without a saved profile gets an empty one (not persisted until they save)
        UserProfile profile = repo.findById(id).orElseGet(() -> new UserProfile(id));
        return ResponseEntity.ok(ProfileResponse.of(profile, username, email));
    }

    @PutMapping("profile")
    @Transactional
    public ResponseEntity<?> updateProfile(@Valid @RequestBody ProfileRequest request,
                                           @RequestHeader(value = "X-User-ID", required = false) String userId,
                                           @RequestHeader(value = "X-User-Name", required = false) String username,
                                           @RequestHeader(value = "X-User-Email", required = false) String email) {
        Long id = parseId(userId);
        if (id == null) return unauthorized();

        UserProfile profile = repo.findById(id).orElseGet(() -> new UserProfile(id));
        profile.apply(request);
        return ResponseEntity.ok(ProfileResponse.of(repo.save(profile), username, email));
    }

    /** Saves only the theme, so a theme switch never overwrites the other profile fields. */
    @PutMapping("profile/theme")
    @Transactional
    public ResponseEntity<?> updateTheme(@Valid @RequestBody ThemeRequest request,
                                         @RequestHeader(value = "X-User-ID", required = false) String userId,
                                         @RequestHeader(value = "X-User-Name", required = false) String username,
                                         @RequestHeader(value = "X-User-Email", required = false) String email) {
        Long id = parseId(userId);
        if (id == null) return unauthorized();

        UserProfile profile = repo.findById(id).orElseGet(() -> new UserProfile(id));
        profile.setTheme(request.theme());
        return ResponseEntity.ok(ProfileResponse.of(repo.save(profile), username, email));
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<Map<String, String>> invalid(MethodArgumentNotValidException e) {
        var field = e.getBindingResult().getFieldError();
        String message = field == null ? "Invalid profile" : field.getField() + " " + field.getDefaultMessage();
        return ResponseEntity.badRequest().body(Map.of("error", message));
    }

    private static ResponseEntity<Map<String, String>> unauthorized() {
        return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Missing user identity"));
    }

    private static Long parseId(String header) {
        if (header == null || header.isBlank()) return null;
        try {
            return Long.parseLong(header.trim());
        } catch (NumberFormatException e) {
            return null;
        }
    }
}
