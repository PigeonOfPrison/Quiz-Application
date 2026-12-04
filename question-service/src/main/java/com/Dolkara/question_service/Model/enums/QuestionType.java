package com.Dolkara.question_service.Model.enums;

/**
 * GATE question types. MCQ: one right option. MSQ: one or more right options,
 * all-or-nothing. NAT: a typed number, right when it falls in [answerMin, answerMax].
 */
public enum QuestionType {
    MCQ,
    MSQ,
    NAT
}
