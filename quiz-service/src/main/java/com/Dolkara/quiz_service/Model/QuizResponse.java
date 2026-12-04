package com.Dolkara.quiz_service.Model;

import lombok.Data;

import java.util.List;

@Data
public class QuizResponse {

    private Integer id;
    private String title;
    /** Time limit in minutes; null = untimed. */
    private Integer durationMinutes;
    private boolean negativeMarking;
    private List<QuestionWrapper> questions;

    public QuizResponse() {

    }

    public QuizResponse(Integer id, List<QuestionWrapper> questions) {
        this.id = id;
        this.questions = questions;
    }

    public QuizResponse(Quiz quiz, List<QuestionWrapper> questions) {
        this.id = quiz.getId();
        this.title = quiz.getTitle();
        this.durationMinutes = quiz.getDurationMinutes();
        this.negativeMarking = quiz.isNegativeMarking();
        this.questions = questions;
    }
}
