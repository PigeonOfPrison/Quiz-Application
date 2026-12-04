package com.Dolkara.quiz_service.service;

import org.junit.jupiter.api.Test;

import java.math.BigDecimal;

import static org.junit.jupiter.api.Assertions.assertEquals;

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
}
