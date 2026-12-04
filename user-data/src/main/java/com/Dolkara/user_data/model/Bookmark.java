package com.Dolkara.user_data.model;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;

import java.time.Instant;

/** A question the user bookmarked. Serialised as {questionId, createdAt}. */
@Entity
@Table(name = "bookmark")
public class Bookmark {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @JsonIgnore
    private Integer id;

    @Column(name = "user_id", nullable = false)
    @JsonIgnore
    private Long userId;

    @Column(name = "question_id", nullable = false)
    private Integer questionId;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected Bookmark() {
    }

    public Bookmark(Long userId, Integer questionId) {
        this.userId = userId;
        this.questionId = questionId;
        this.createdAt = Instant.now();
    }

    public Integer getId() {
        return id;
    }

    public Long getUserId() {
        return userId;
    }

    public Integer getQuestionId() {
        return questionId;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}
