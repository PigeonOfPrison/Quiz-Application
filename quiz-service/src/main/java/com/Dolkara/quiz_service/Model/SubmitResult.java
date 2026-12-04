package com.Dolkara.quiz_service.Model;

import java.math.BigDecimal;
import java.util.List;

/**
 * Response of POST /quiz/submit/{id}. score is in marks (2 decimals): correct answers,
 * minus 1/3 per wrong MCQ answer when negativeMarking is on (MSQ and NAT are never
 * negatively marked); it can be negative. wrong counts every wrong answer, of any type.
 */
public record SubmitResult(Integer attemptId, BigDecimal score, int total, int correct, int wrong,
                           boolean negativeMarking, List<ReviewItem> results) {
}
