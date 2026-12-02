package com.Dolkara.question_service.Model;

/**
 * Per-question outcome returned after a quiz is submitted, so the result screen
 * can show what the user picked, the right answer and the hint.
 */
public record ReviewItem(Integer id, String chosen, String answer, boolean correct, String hint) {
}
