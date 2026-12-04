package com.Dolkara.quiz_service.Model;

import jakarta.persistence.*;
import lombok.Data;

import java.util.List;

@Entity
@Data
@Table(name = "quiz")
public class Quiz {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id")
    private Integer id;

    @Column(name = "title")
    private String title;

    @Column(name = "category")
    private String category;

    @Column(name = "number_of_questions")
    private int numberOfQuestions;

    /** Time limit in minutes; null = untimed. */
    @Column(name = "duration_minutes")
    private Integer durationMinutes;

    /** A wrong answer costs 1/3 of a mark (a skipped one costs nothing). */
    @Column(name = "negative_marking", nullable = false)
    private boolean negativeMarking;

    // can't make
    @ElementCollection
    private List<Integer> questionIds;

    public Quiz() {

    }

    public Quiz(String title, String category, int numberOfQuestions) {
        this.title = title;
        this.category = category;
        this.numberOfQuestions = numberOfQuestions;
    }

}
