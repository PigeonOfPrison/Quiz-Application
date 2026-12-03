package com.Dolkara.quiz_service.controller;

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

import java.util.List;

import static org.mockito.ArgumentMatchers.anyList;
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
                new QuizSummary(3, "Java basics", "java", 5))));

        mvc.perform(get("/quiz/all"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(3))
                .andExpect(jsonPath("$[0].title").value("Java basics"))
                .andExpect(jsonPath("$[0].numberOfQuestions").value(5));
    }

    @Test
    void submitPassesUserIdAndEmailFromGatewayHeaders() throws Exception {
        SubmitResult result = new SubmitResult(11, 1, 2, List.of(
                new ReviewItem(1, "extends", "extends", true, null),
                new ReviewItem(2, null, "Thread", false, "Think subclassing")));
        when(quizService.calculateResult(eq(4), anyList(), eq("a@example.com"), eq(42L)))
                .thenReturn(ResponseEntity.ok(result));

        mvc.perform(post("/quiz/submit/4")
                        .header("X-User-ID", "42")
                        .header("X-User-Email", "a@example.com")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("[{\"id\":1,\"response\":\"extends\"}]"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.attemptId").value(11))
                .andExpect(jsonPath("$.score").value(1))
                .andExpect(jsonPath("$.results[1].correct").value(false))
                .andExpect(jsonPath("$.results[1].hint").value("Think subclassing"));
    }

    @Test
    void malformedUserIdHeaderBecomesNull() throws Exception {
        when(quizService.getAttempts(null)).thenReturn(ResponseEntity.status(401).build());

        mvc.perform(get("/quiz/attempts").header("X-User-ID", "not-a-number"))
                .andExpect(status().isUnauthorized());
        verify(quizService).getAttempts(isNull());
    }
}
