package com.Dolkara.question_service.Model;

import com.Dolkara.question_service.Model.enums.QuestionType;
import lombok.Data;

/** A question as the player gets it: no answer, no explanation. Options are null for NAT. */
@Data
public class QuestionWrapper {

    private Integer id;

    private String questionTitle;

    private QuestionType type;

    private String option1;

    private String option2;

    private String option3;

    private String option4;

    public QuestionWrapper(Integer id, String questionTitle, QuestionType type,
                           String option1, String option2, String option3, String option4) {
        this.id = id;
        this.questionTitle = questionTitle;
        this.type = type;
        this.option1 = option1;
        this.option2 = option2;
        this.option3 = option3;
        this.option4 = option4;
    }

    public static QuestionWrapper of(Question q) {
        return new QuestionWrapper(q.getId(), q.getQuestionTitle(), q.getType(),
                q.getOption1(), q.getOption2(), q.getOption3(), q.getOption4());
    }
}
