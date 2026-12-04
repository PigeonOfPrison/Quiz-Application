package com.Dolkara.quiz_service.Model;

import jakarta.persistence.*;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.Instant;

/**
 * One submitted quiz. Title and category are copied in so the dashboard keeps
 * working even if the quiz is later renamed or deleted.
 */
@Entity
@Data
@NoArgsConstructor
@Table(name = "quiz_attempt")
public class QuizAttempt {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id")
    private Integer id;

    @Column(name = "quiz_id", nullable = false)
    private Integer quizId;

    @Column(name = "user_id")
    private Long userId;

    @Column(name = "quiz_title")
    private String quizTitle;

    @Column(name = "category")
    private String category;

    /** Marks: correct answers, minus 1/3 per wrong one under negative marking. */
    @Column(name = "score", nullable = false, precision = 7, scale = 2)
    private BigDecimal score;

    @Column(name = "correct", nullable = false)
    private int correct;

    @Column(name = "wrong", nullable = false)
    private int wrong;

    @Column(name = "negative_marking", nullable = false)
    private boolean negativeMarking;

    @Column(name = "total", nullable = false)
    private int total;

    @Column(name = "submitted_at", nullable = false)
    private Instant submittedAt;

    public QuizAttempt(Quiz quiz, Long userId, BigDecimal score, int correct, int wrong, int total) {
        this.quizId = quiz.getId();
        this.quizTitle = quiz.getTitle();
        this.category = quiz.getCategory();
        this.negativeMarking = quiz.isNegativeMarking();
        this.userId = userId;
        this.score = score;
        this.correct = correct;
        this.wrong = wrong;
        this.total = total;
        this.submittedAt = Instant.now();
    }
}
