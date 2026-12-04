package com.Dolkara.question_service.Model;

import com.Dolkara.question_service.Model.enums.QuestionType;

import java.math.BigDecimal;
import java.util.List;

/**
 * Per-question outcome returned after a quiz is submitted, so the result screen
 * can show what the user picked, the right answer, the hint and the explanation.
 *
 * @param chosen         the response as sent: option numbers ("2", "1,3") or, for NAT, the typed number
 * @param correctOptions right option numbers (1-4) for MCQ and MSQ; empty for NAT
 * @param answerMin      NAT only: the accepted range, inclusive
 * @param answer         the right answer as display text
 */
public record ReviewItem(Integer id, QuestionType type, String chosen, List<Integer> correctOptions,
                         BigDecimal answerMin, BigDecimal answerMax, String answer, boolean correct,
                         String hint, String explanation) {
}
