package com.Dolkara.quiz_service.Model;

import java.math.BigDecimal;
import java.util.List;

/**
 * Mirrors question-service's ReviewItem: one row of the post-submit review.
 * type is MCQ, MSQ or NAT; chosen is the response as sent ("2", "1,3", or a number for NAT).
 */
public record ReviewItem(Integer id, String type, String chosen, List<Integer> correctOptions,
                         BigDecimal answerMin, BigDecimal answerMax, String answer, boolean correct,
                         String hint, String explanation) {

    /** Answered (not skipped) and wrong. */
    public boolean wrong() {
        return !correct && chosen != null && !chosen.isBlank();
    }

    /** GATE rules: only a wrong MCQ answer is negatively marked; MSQ and NAT never lose marks. */
    public boolean penalised() {
        return wrong() && (type == null || "MCQ".equals(type));
    }
}
