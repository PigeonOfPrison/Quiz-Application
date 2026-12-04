package com.Dolkara.quiz_service.Model;

import java.time.Instant;

/**
 * GET /quiz/mistakes: a question the user's latest answer to was wrong.
 * wrongCount counts every wrong answer to it; lastWrongAt is that latest answer.
 */
public record Mistake(Integer questionId, int wrongCount, Instant lastWrongAt) {
}
