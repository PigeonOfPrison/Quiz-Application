package com.Dolkara.quiz_service.Model;

import java.util.List;

/** Response of POST /quiz/submit/{id}. */
public record SubmitResult(Integer attemptId, int score, int total, List<ReviewItem> results) {
}
