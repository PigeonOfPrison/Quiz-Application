package com.Dolkara.question_service.controller;

import com.Dolkara.question_service.Model.CategoryCount;
import com.Dolkara.question_service.Model.ReviewItem;
import com.Dolkara.question_service.Model.enums.QuestionType;
import com.Dolkara.question_service.service.QuestionService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Web layer only: routing, the ROLE_ADMIN check and JSON shape. QuestionService is mocked. */
@WebMvcTest(QuestionController.class)
class QuestionControllerTest {

    private static final String QUESTION = """
            {"category":"java","difficulty":"easy","questionTitle":"Q?","option1":"a","option2":"b",
             "option3":"c","option4":"d","answer":"a"}""";

    @Autowired
    MockMvc mvc;

    @MockitoBean
    QuestionService questionService;

    @Test
    void categoriesReturnsNameAndCount() throws Exception {
        CategoryCount java = new CategoryCount() {
            public String getCategory() { return "java"; }
            public Long getCount() { return 10L; }
        };
        when(questionService.getCategories()).thenReturn(ResponseEntity.ok(List.of(java)));

        mvc.perform(get("/question/categories"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].category").value("java"))
                .andExpect(jsonPath("$[0].count").value(10));
    }

    @Test
    void createWithoutAdminRoleIsForbidden() throws Exception {
        mvc.perform(post("/question/create")
                        .header("X-User-Roles", "ROLE_USER")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(QUESTION))
                .andExpect(status().isForbidden());
        verify(questionService, never()).addQuestion(any());
    }

    @Test
    void createWithAdminRoleReachesTheService() throws Exception {
        when(questionService.addQuestion(any())).thenReturn(new ResponseEntity<>("success", HttpStatus.CREATED));

        mvc.perform(post("/question/create")
                        .header("X-User-Roles", "ROLE_USER, ROLE_ADMIN")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(QUESTION))
                .andExpect(status().isCreated())
                .andExpect(content().string("success"));
    }

    @Test
    void reviewReturnsOneItemPerResponse() throws Exception {
        when(questionService.reviewResponses(anyList())).thenReturn(ResponseEntity.ok(List.of(
                new ReviewItem(7, QuestionType.MCQ, "2", List.of(1), null, null, "a", false,
                        "First letter", "**a** comes first."))));

        mvc.perform(post("/question/review")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("[{\"id\":7,\"response\":\"2\"}]"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(7))
                .andExpect(jsonPath("$[0].correct").value(false))
                .andExpect(jsonPath("$[0].answer").value("a"))
                .andExpect(jsonPath("$[0].type").value("MCQ"))
                .andExpect(jsonPath("$[0].correctOptions[0]").value(1))
                .andExpect(jsonPath("$[0].explanation").value("**a** comes first."));
    }
}
