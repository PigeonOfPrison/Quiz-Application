package com.Dolkara.quiz_service.Model;

import jakarta.persistence.*;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;

/** One answered question of an attempt. Skipped questions have no row. */
@Entity
@Data
@NoArgsConstructor
@Table(name = "quiz_attempt_item")
public class QuizAttemptItem {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id")
    private Integer id;

    @Column(name = "attempt_id", nullable = false)
    private Integer attemptId;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "question_id", nullable = false)
    private Integer questionId;

    @Column(name = "correct", nullable = false)
    private boolean correct;

    @Column(name = "answered_at", nullable = false)
    private Instant answeredAt;

    public QuizAttemptItem(QuizAttempt attempt, Integer questionId, boolean correct) {
        this.attemptId = attempt.getId();
        this.userId = attempt.getUserId();
        this.questionId = questionId;
        this.correct = correct;
        this.answeredAt = attempt.getSubmittedAt();
    }
}
