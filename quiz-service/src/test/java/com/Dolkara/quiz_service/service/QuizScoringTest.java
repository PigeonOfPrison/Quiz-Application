package com.Dolkara.quiz_service.service;

import com.Dolkara.quiz_service.Model.ReviewItem;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** Marks rules for B2: +1 correct, -1/3 wrong under negative marking, 0 skipped. */
class QuizScoringTest {

    @Test
    void withoutNegativeMarkingWrongAnswersCostNothing() {
        assertEquals(new BigDecimal("7.00"), QuizService.marks(7, 3, false));
    }

    @Test
    void negativeMarkingTakesAThirdPerWrongAnswer() {
        assertEquals(new BigDecimal("6.00"), QuizService.marks(7, 3, true));
        assertEquals(new BigDecimal("6.67"), QuizService.marks(7, 1, true));
        assertEquals(new BigDecimal("1.33"), QuizService.marks(2, 2, true));
    }

    @Test
    void scoreCanGoBelowZero() {
        assertEquals(new BigDecimal("-0.67"), QuizService.marks(0, 2, true));
    }

    private static ReviewItem item(String type, String chosen, boolean correct) {
        return new ReviewItem(1, type, chosen, List.of(), null, null, "x", correct, null, null);
    }

    @Test
    void onlyWrongMcqAnswersArePenalised() {
        assertTrue(item("MCQ", "2", false).penalised());
        assertTrue(item(null, "2", false).penalised(), "a missing type is treated as MCQ");
        assertFalse(item("MSQ", "1,2", false).penalised());
        assertFalse(item("NAT", "3.5", false).penalised());
        assertTrue(item("NAT", "3.5", false).wrong(), "MSQ/NAT wrong answers still count as wrong");
    }

    @Test
    void skippedAndCorrectAnswersAreNeitherWrongNorPenalised() {
        assertFalse(item("MCQ", null, false).wrong());
        assertFalse(item("MCQ", " ", false).penalised());
        assertFalse(item("MCQ", "1", true).wrong());
    }
}
