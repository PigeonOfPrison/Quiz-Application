package com.Dolkara.api_content_service.controller;

import com.Dolkara.api_content_service.entity.Question;
import com.Dolkara.api_content_service.entity.TriviaRequest;
import com.Dolkara.api_content_service.service.ITriviaService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.reactive.function.client.WebClientResponseException;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("trivia")
public class TriviaController {

    private static final int DEFAULT_AMOUNT = 10;
    private static final int MAX_AMOUNT = 50; // Open Trivia DB's own limit

    private final ITriviaService triviaService;

    public TriviaController(ITriviaService triviaService) {
        this.triviaService = triviaService;
    }

    @GetMapping("get")
    public List<Question> getTrivia(TriviaRequest req) {
        return triviaService.getTrivia(withDefaults(req));
    }

    @GetMapping("refresh")
    public List<Question> refreshTrivia(TriviaRequest req) {
        return triviaService.refreshTrivia(withDefaults(req));
    }

    /**
     * Open Trivia DB allows one request per IP every 5 seconds and answers 429 otherwise.
     * Pass that on as 429 (not 500), so the gateway's Retry filter doesn't hammer it again
     * and clients can show a "try again" message.
     */
    @ExceptionHandler(WebClientResponseException.TooManyRequests.class)
    public ResponseEntity<Map<String, String>> rateLimited() {
        return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                .body(Map.of("error", "Open Trivia DB is busy. Try again in a few seconds."));
    }

    // Open Trivia DB rejects a request without an amount, so default it (this also keeps cache keys stable).
    private static TriviaRequest withDefaults(TriviaRequest req) {
        Integer amount = req.getAmount();
        if (amount == null || amount < 1) req.setAmount(DEFAULT_AMOUNT);
        else if (amount > MAX_AMOUNT) req.setAmount(MAX_AMOUNT);
        return req;
    }
}
