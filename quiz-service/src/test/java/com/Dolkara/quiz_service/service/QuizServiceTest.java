package com.Dolkara.quiz_service.service;

import org.junit.jupiter.api.Tag;
import com.Dolkara.quiz_service.Model.SubmitResult;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

import java.util.ArrayList;


import static org.junit.jupiter.api.Assertions.*;


@Tag("integration") // needs live infra (Postgres, Consul, Kafka...); see README "Tests"
@SpringBootTest
public class QuizServiceTest {

    private final QuizService quizService;

    @Autowired
    public QuizServiceTest(QuizService quizService) {
        this.quizService = quizService;
    }

    @Test
    public void testQuizService() {
        SubmitResult result = quizService.calculateResult(6, new ArrayList<>(), "e2e_test@example.com", null).getBody();
        assertNotNull(result);
        assertEquals(0, result.score().signum());
    }

}
