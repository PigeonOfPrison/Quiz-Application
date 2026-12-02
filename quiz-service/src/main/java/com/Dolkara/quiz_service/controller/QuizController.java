package com.Dolkara.quiz_service.controller;

import com.Dolkara.quiz_service.Model.*;
import com.Dolkara.quiz_service.service.QuizService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("quiz")
public class QuizController {

    private final QuizService quizService;

    @Autowired
    public QuizController(QuizService quizService) {
        this.quizService = quizService;
    }

    @PostMapping("create")
    public ResponseEntity<Quiz> createQuiz(@RequestBody QuizDto qd) {
        return quizService.createQuiz(qd.getCategory(), qd.getNumQ(), qd.getTitle());
    }

    @GetMapping("all")
    public ResponseEntity<List<QuizSummary>> getAllQuizzes() {
        return quizService.getAllQuizzes();
    }

    @GetMapping("get/{id}")
    public ResponseEntity<QuizResponse> getQuizQuestions(@PathVariable Integer id) {
        return quizService.getQuizQuestions(id);
    }

    @GetMapping("get/random")
    public ResponseEntity<QuizResponse> getRandomQuizQuestions() {
        return quizService.getRandomQuizQuestions();
    }

    // X-User-* headers are set by the gateway's JwtFilter from the verified token.
    @PostMapping("submit/{id}")
    public ResponseEntity<SubmitResult> submitQuiz(@PathVariable Integer id,
                                                   @RequestBody List<Response> responses,
                                                   @RequestHeader(value = "X-User-Email", required = false) String email,
                                                   @RequestHeader(value = "X-User-ID", required = false) String userId) {
        return quizService.calculateResult(id, responses, email, parseUserId(userId));
    }

    @GetMapping("attempts")
    public ResponseEntity<List<QuizAttempt>> getAttempts(@RequestHeader(value = "X-User-ID", required = false) String userId) {
        return quizService.getAttempts(parseUserId(userId));
    }

    private static Long parseUserId(String header) {
        if (header == null || header.isBlank()) return null;
        try {
            return Long.parseLong(header.trim());
        } catch (NumberFormatException e) {
            return null;
        }
    }
}
