package com.Dolkara.quiz_service.controller;

import com.Dolkara.quiz_service.Model.Mistake;
import com.Dolkara.quiz_service.Model.Quiz;
import com.Dolkara.quiz_service.Model.QuizDto;
import com.Dolkara.quiz_service.Model.QuizResponse;
import com.Dolkara.quiz_service.Model.QuizSummary;
import com.Dolkara.quiz_service.Model.ReviewItem;
import com.Dolkara.quiz_service.Model.SubmitResult;
import com.Dolkara.quiz_service.service.QuizService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Web layer only: routing, header parsing and JSON shape. QuizService is mocked. */
@WebMvcTest(QuizController.class)
class QuizControllerTest {

    @Autowired
    MockMvc mvc;

    @MockitoBean
    QuizService quizService;

    @Test
    void allQuizzesReturnsSummaries() throws Exception {
        when(quizService.getAllQuizzes()).thenReturn(ResponseEntity.ok(List.of(
                new QuizSummary(3, "Java basics", "java", 5, 30, true),
                new QuizSummary(2, "Untimed", "java", 4, null, false))));

        mvc.perform(get("/quiz/all"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(3))
                .andExpect(jsonPath("$[0].title").value("Java basics"))
                .andExpect(jsonPath("$[0].numberOfQuestions").value(5))
                .andExpect(jsonPath("$[0].durationMinutes").value(30))
                .andExpect(jsonPath("$[0].negativeMarking").value(true))
                .andExpect(jsonPath("$[1].durationMinutes").isEmpty())
                .andExpect(jsonPath("$[1].negativeMarking").value(false));
    }

    @Test
    void createPassesDurationAndNegativeMarking() throws Exception {
        Quiz quiz = new Quiz("Timed", "java", 3);
        quiz.setId(9);
        quiz.setDurationMinutes(1);
        quiz.setNegativeMarking(true);
        when(quizService.createQuiz(any(QuizDto.class))).thenReturn(ResponseEntity.status(201).body(quiz));

        mvc.perform(post("/quiz/create")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Timed\",\"category\":\"java\",\"numQ\":3,"
                                + "\"durationMinutes\":1,\"negativeMarking\":true}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.durationMinutes").value(1))
                .andExpect(jsonPath("$.negativeMarking").value(true));

        verify(quizService).createQuiz(argThat(d -> d.getNumQ() == 3
                && Integer.valueOf(1).equals(d.getDurationMinutes()) && d.isNegativeMarking()));
    }

    @Test
    void getQuizReturnsTimingAndMarkingRules() throws Exception {
        Quiz quiz = new Quiz("Timed", "java", 0);
        quiz.setId(9);
        quiz.setDurationMinutes(45);
        when(quizService.getQuizQuestions(9)).thenReturn(ResponseEntity.ok(new QuizResponse(quiz, List.of())));

        mvc.perform(get("/quiz/get/9"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(9))
                .andExpect(jsonPath("$.durationMinutes").value(45))
                .andExpect(jsonPath("$.negativeMarking").value(false));
    }

    @Test
    void submitPassesUserIdAndEmailFromGatewayHeaders() throws Exception {
        SubmitResult result = new SubmitResult(11, new BigDecimal("0.67"), 3, 1, 1, true, List.of(
                new ReviewItem(1, "MCQ", "1", List.of(1), null, null, "extends", true, null, null),
                new ReviewItem(2, "MSQ", null, List.of(1, 3), null, null, "Thread; Runnable", false,
                        "Think subclassing", "Both ways create a thread."),
                new ReviewItem(3, "NAT", "8", List.of(), new BigDecimal("32"), new BigDecimal("32"), "32", false,
                        null, null)));
        when(quizService.calculateResult(eq(4), anyList(), eq("a@example.com"), eq(42L)))
                .thenReturn(ResponseEntity.ok(result));

        mvc.perform(post("/quiz/submit/4")
                        .header("X-User-ID", "42")
                        .header("X-User-Email", "a@example.com")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("[{\"id\":1,\"response\":\"extends\"}]"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.attemptId").value(11))
                .andExpect(jsonPath("$.score").value(0.67))
                .andExpect(jsonPath("$.correct").value(1))
                .andExpect(jsonPath("$.wrong").value(1))
                .andExpect(jsonPath("$.negativeMarking").value(true))
                .andExpect(jsonPath("$.results[1].correct").value(false))
                .andExpect(jsonPath("$.results[1].hint").value("Think subclassing"))
                .andExpect(jsonPath("$.results[1].type").value("MSQ"))
                .andExpect(jsonPath("$.results[1].correctOptions[1]").value(3))
                .andExpect(jsonPath("$.results[1].explanation").value("Both ways create a thread."))
                .andExpect(jsonPath("$.results[2].answerMin").value(32))
                // wrong() and penalised() are helpers, not part of the wire shape
                .andExpect(jsonPath("$.results[0].wrong").doesNotExist());
    }

    @Test
    void malformedUserIdHeaderBecomesNull() throws Exception {
        when(quizService.getAttempts(null)).thenReturn(ResponseEntity.status(401).build());

        mvc.perform(get("/quiz/attempts").header("X-User-ID", "not-a-number"))
                .andExpect(status().isUnauthorized());
        verify(quizService).getAttempts(isNull());
    }

    @Test
    void mistakesNeedAUserAndPassTheLimit() throws Exception {
        mvc.perform(get("/quiz/mistakes")).andExpect(status().isUnauthorized());

        when(quizService.getMistakes(42L, 5)).thenReturn(List.of(new Mistake(7, 2, Instant.parse("2026-12-01T10:00:00Z"))));
        mvc.perform(get("/quiz/mistakes?limit=5").header("X-User-ID", "42"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].questionId").value(7))
                .andExpect(jsonPath("$[0].wrongCount").value(2));
    }

    @Test
    void practiceIsBuiltForTheCallingUser() throws Exception {
        mvc.perform(post("/quiz/practice").contentType(MediaType.APPLICATION_JSON).content("{\"questionIds\":[1]}"))
                .andExpect(status().isUnauthorized());

        Quiz quiz = new Quiz("Practice", "Revision", 2);
        quiz.setId(30);
        when(quizService.createPractice(any(), eq(42L))).thenAnswer(inv -> new ResponseEntity<>(quiz, org.springframework.http.HttpStatus.CREATED));
        mvc.perform(post("/quiz/practice").header("X-User-ID", "42")
                        .contentType(MediaType.APPLICATION_JSON).content("{\"questionIds\":[3,1]}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(30));
        verify(quizService).createPractice(argThat(r -> r.questionIds().equals(List.of(3, 1))), eq(42L));
    }
}
