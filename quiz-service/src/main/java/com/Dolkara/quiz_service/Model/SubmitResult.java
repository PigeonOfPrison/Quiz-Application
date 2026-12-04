package com.Dolkara.quiz_service.Model;

import java.math.BigDecimal;
import java.util.List;

/**
 * Response of POST /quiz/submit/{id}. score is in marks (2 decimals): correct answers,
 * minus 1/3 per wrong answer when negativeMarking is on; it can be negative.
 */
public record SubmitResult(Integer attemptId, BigDecimal score, int total, int correct, int wrong,
                           boolean negativeMarking, List<ReviewItem> results) {
}
