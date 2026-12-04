package com.Dolkara.user_data.controller;

import com.Dolkara.user_data.dao.BookmarkRepo;
import com.Dolkara.user_data.model.Bookmark;
import com.Dolkara.user_data.model.BookmarkRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

/**
 * Bookmarked questions. Like the profile, the caller is identified only by the
 * gateway's X-User-ID header, so a user only ever sees and changes their own.
 */
@RestController
@RequestMapping("user/bookmarks")
public class BookmarkController {

    private final BookmarkRepo repo;

    public BookmarkController(BookmarkRepo repo) {
        this.repo = repo;
    }

    /** Newest first: [{questionId, createdAt}] */
    @GetMapping
    public ResponseEntity<?> list(@RequestHeader(value = "X-User-ID", required = false) String userId) {
        Long id = parseId(userId);
        if (id == null) return unauthorized();
        return ResponseEntity.ok(repo.findByUserIdOrderByCreatedAtDescIdDesc(id));
    }

    /** Idempotent: 201 for a new bookmark, 200 with the existing one. */
    @PostMapping
    @Transactional
    public ResponseEntity<?> add(@Valid @RequestBody BookmarkRequest request,
                                 @RequestHeader(value = "X-User-ID", required = false) String userId) {
        Long id = parseId(userId);
        if (id == null) return unauthorized();
        return repo.findByUserIdAndQuestionId(id, request.questionId())
                .<ResponseEntity<?>>map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.status(HttpStatus.CREATED)
                        .body(repo.save(new Bookmark(id, request.questionId()))));
    }

    /** 204 whether or not it was bookmarked. */
    @DeleteMapping("{questionId}")
    @Transactional
    public ResponseEntity<?> remove(@PathVariable Integer questionId,
                                    @RequestHeader(value = "X-User-ID", required = false) String userId) {
        Long id = parseId(userId);
        if (id == null) return unauthorized();
        repo.deleteByUserIdAndQuestionId(id, questionId);
        return ResponseEntity.noContent().build();
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<Map<String, String>> invalid(MethodArgumentNotValidException e) {
        var field = e.getBindingResult().getFieldError();
        String message = field == null ? "Invalid bookmark" : field.getField() + " " + field.getDefaultMessage();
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
