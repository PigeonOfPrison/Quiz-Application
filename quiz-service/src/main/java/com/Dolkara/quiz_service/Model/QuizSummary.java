package com.Dolkara.quiz_service.Model;

/** Catalogue entry for GET /quiz/all: the quiz without its question ids. */
public record QuizSummary(Integer id, String title, String category, int numberOfQuestions,
                          Integer durationMinutes, boolean negativeMarking) {

    public static QuizSummary of(Quiz quiz) {
        return new QuizSummary(quiz.getId(), quiz.getTitle(), quiz.getCategory(), quiz.getNumberOfQuestions(),
                quiz.getDurationMinutes(), quiz.isNegativeMarking());
    }
}
