package com.Dolkara.question_service.Model;

import com.Dolkara.question_service.Model.enums.Difficulty;
import com.Dolkara.question_service.Model.enums.QuestionType;
import jakarta.persistence.*;
import lombok.Data;

import java.math.BigDecimal;

//public enum Difficulty {easy, medium, hard, insane} : moved to a separate file

// in order to use java enums with the postgreSQl ones, a number of steps need to be taken :
// S1 -> same type of enum needs to be created in both java and postgres
// S2 -> use @Enumerated(EnumType.String) in the entity
// S3 -> write the following query in the given db :
// CREATE CAST (varchar AS difficulty) WITH INOUT AS IMPLICIT;

// entities are called model in the MVC arch., hence the name of the package
@Entity
@Table(name ="question")
@Data   // lombok annotation that creates getters and setters
public class Question {


    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id")
    private Integer id;

    @Column(name = "category", length = 45)
    private String category;

    @Enumerated(EnumType.STRING)
    @Column(name = "difficulty_level")
    private Difficulty difficulty;

    /** MCQ unless set. Question text, options and explanation are Markdown (with $maths$). */
    @Enumerated(EnumType.STRING)
    @Column(name = "question_type", nullable = false, length = 3)
    private QuestionType type = QuestionType.MCQ;

    @Column(name = "question_title", nullable = false)
    private String questionTitle;

    // Options are null for NAT questions
    @Column(name = "option1")
    private String option1;

    @Column(name = "option2")
    private String option2;

    @Column(name = "option3")
    private String option3;

    @Column(name = "option4")
    private String option4;

    /** The right answer as display text. For MCQ/MSQ it is rebuilt from answerOptions on save. */
    @Column(name = "answer", nullable = false)
    private String answer;

    /** MCQ/MSQ: right option numbers, sorted and comma separated ("2", "1,3"). Answers are checked against this. */
    @Column(name = "answer_options", length = 20)
    private String answerOptions;

    /** NAT: the accepted range, inclusive. answerMax defaults to answerMin. */
    @Column(name = "answer_min", precision = 12, scale = 4)
    private BigDecimal answerMin;

    @Column(name = "answer_max", precision = 12, scale = 4)
    private BigDecimal answerMax;

    /** Shown on the result page after submitting. */
    @Column(name = "explanation")
    private String explanation;

//    @JdbcTypeCode(Types.ARRAY)
//    @Column(name = "tags", columnDefinition = "varchar(20)[]")
//    private String[] tags;

    @Column(name = "hint")
    private String hint;


}
