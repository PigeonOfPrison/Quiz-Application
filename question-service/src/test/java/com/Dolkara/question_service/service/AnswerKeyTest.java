package com.Dolkara.question_service.service;

import com.Dolkara.question_service.Model.Question;
import com.Dolkara.question_service.Model.enums.QuestionType;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

/** B3 answer rules: option numbers for MCQ/MSQ (MSQ all-or-nothing), an inclusive range for NAT. */
class AnswerKeyTest {

    private static Question choice(QuestionType type, String answerOptions, String answer) {
        Question q = new Question();
        q.setType(type);
        q.setQuestionTitle("Q?");
        q.setOption1("a");
        q.setOption2("b");
        q.setOption3("c");
        q.setOption4("d");
        q.setAnswerOptions(answerOptions);
        q.setAnswer(answer);
        return q;
    }

    private static Question nat(String min, String max) {
        Question q = new Question();
        q.setType(QuestionType.NAT);
        q.setQuestionTitle("How much?");
        q.setAnswerMin(new BigDecimal(min));
        q.setAnswerMax(max == null ? null : new BigDecimal(max));
        return q;
    }

    @Test
    void mcqFromAnswerTextGetsItsOptionNumber() {
        Question q = choice(null, null, " c ");
        AnswerKey.normalise(q);
        assertEquals(QuestionType.MCQ, q.getType());
        assertEquals("3", q.getAnswerOptions());
        assertEquals("c", q.getAnswer());
        assertTrue(AnswerKey.isCorrect(q, "3"));
        assertTrue(AnswerKey.isCorrect(q, " 3 "));
        assertFalse(AnswerKey.isCorrect(q, "c"), "option text is not compared");
        assertFalse(AnswerKey.isCorrect(q, "2"));
        assertFalse(AnswerKey.isCorrect(q, null));
        assertFalse(AnswerKey.isCorrect(q, ""));
    }

    @Test
    void mcqWithTwoRightOptionsIsRejected() {
        assertThrows(IllegalArgumentException.class, () -> AnswerKey.normalise(choice(QuestionType.MCQ, "1,2", null)));
    }

    @Test
    void msqIsAllOrNothingWhateverTheOrder() {
        Question q = choice(QuestionType.MSQ, "3, 1", null);
        AnswerKey.normalise(q);
        assertEquals("1,3", q.getAnswerOptions());
        assertEquals("a; c", q.getAnswer());
        assertEquals(List.of(1, 3), AnswerKey.correctOptions(q));
        assertTrue(AnswerKey.isCorrect(q, "1,3"));
        assertTrue(AnswerKey.isCorrect(q, "3,1"));
        assertFalse(AnswerKey.isCorrect(q, "1"), "no partial marks");
        assertFalse(AnswerKey.isCorrect(q, "1,2,3"));
        assertFalse(AnswerKey.isCorrect(q, "1,5"));
    }

    @Test
    void msqNeedsAnswerOptions() {
        assertThrows(IllegalArgumentException.class, () -> AnswerKey.normalise(choice(QuestionType.MSQ, null, "a")));
    }

    @Test
    void choiceQuestionsNeedFourOptions() {
        Question q = choice(QuestionType.MCQ, "1", null);
        q.setOption4(" ");
        assertThrows(IllegalArgumentException.class, () -> AnswerKey.normalise(q));
    }

    @Test
    void natAcceptsTheRangeInclusive() {
        Question q = nat("2.5", "2.6");
        q.setOption1("ignored");
        AnswerKey.normalise(q);
        assertNull(q.getOption1());
        assertEquals("2.5 to 2.6", q.getAnswer());
        assertEquals(List.of(), AnswerKey.correctOptions(q));
        assertTrue(AnswerKey.isCorrect(q, "2.5"));
        assertTrue(AnswerKey.isCorrect(q, "2.55"));
        assertTrue(AnswerKey.isCorrect(q, "2.60"));
        assertFalse(AnswerKey.isCorrect(q, "2.61"));
        assertFalse(AnswerKey.isCorrect(q, "abc"));
    }

    @Test
    void natWithOneValueNeedsThatValue() {
        Question q = nat("42", null);
        AnswerKey.normalise(q);
        assertEquals(new BigDecimal("42"), q.getAnswerMax());
        assertEquals("42", q.getAnswer());
        assertTrue(AnswerKey.isCorrect(q, "42.0"));
        assertTrue(AnswerKey.isCorrect(q, "-0") == false);
    }

    @Test
    void natRangeMustBeOrdered() {
        assertThrows(IllegalArgumentException.class, () -> AnswerKey.normalise(nat("3", "2")));
    }
}
