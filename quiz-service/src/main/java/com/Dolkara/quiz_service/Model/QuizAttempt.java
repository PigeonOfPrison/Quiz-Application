package com.Dolkara.quiz_service.Model;

import jakarta.persistence.*;
import lombok.Data;
import lombok.NoArgsConstructor;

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

    @Column(name = "score", nullable = false)
    private int score;

    @Column(name = "total", nullable = false)
    private int total;

    @Column(name = "submitted_at", nullable = false)
    private Instant submittedAt;

    public QuizAttempt(Quiz quiz, Long userId, int score, int total) {
        this.quizId = quiz.getId();
        this.quizTitle = quiz.getTitle();
        this.category = quiz.getCategory();
        this.userId = userId;
        this.score = score;
        this.total = total;
        this.submittedAt = Instant.now();
    }
}
