package com.Dolkara.quiz_service.Model;

/** Mirrors question-service's ReviewItem: one row of the post-submit review. */
public record ReviewItem(Integer id, String chosen, String answer, boolean correct, String hint) {
}
