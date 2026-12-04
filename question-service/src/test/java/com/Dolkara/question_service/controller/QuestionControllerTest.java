package com.Dolkara.question_service.controller;

import com.Dolkara.question_service.Model.CategoryCount;
import com.Dolkara.question_service.Model.ImportResult;
import com.Dolkara.question_service.Model.QuestionPage;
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
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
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

    @Test
    void adminEndpointsAreForbiddenWithoutAdminRole() throws Exception {
        mvc.perform(get("/question/all").header("X-User-Roles", "ROLE_USER")).andExpect(status().isForbidden());
        mvc.perform(put("/question/3").contentType(MediaType.APPLICATION_JSON).content(QUESTION))
                .andExpect(status().isForbidden());
        mvc.perform(delete("/question/3").header("X-User-Roles", "ROLE_USER")).andExpect(status().isForbidden());
        mvc.perform(post("/question/import").header("X-User-Roles", "ROLE_USER")
                        .contentType(MediaType.APPLICATION_JSON).content("[" + QUESTION + "]"))
                .andExpect(status().isForbidden());
        verifyNoInteractions(questionService);
    }

    @Test
    void listPassesPagingAndFilters() throws Exception {
        when(questionService.listQuestions(eq(2), eq(10), eq("java"), isNull()))
                .thenReturn(new QuestionPage(List.of(), 2, 10, 25));

        mvc.perform(get("/question/all?page=2&size=10&category=java").header("X-User-Roles", "ROLE_ADMIN"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.page").value(2))
                .andExpect(jsonPath("$.total").value(25));
    }

    @Test
    void updateAndDeleteReachTheServiceForAdmins() throws Exception {
        when(questionService.updateQuestion(anyInt(), any())).thenAnswer(inv -> ResponseEntity.ok(inv.getArgument(1)));
        when(questionService.deleteQuestion(3)).thenReturn(ResponseEntity.noContent().build());

        mvc.perform(put("/question/3").header("X-User-Roles", "ROLE_ADMIN")
                        .contentType(MediaType.APPLICATION_JSON).content(QUESTION))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.questionTitle").value("Q?"));
        mvc.perform(delete("/question/3").header("X-User-Roles", "ROLE_ADMIN")).andExpect(status().isNoContent());
    }

    @Test
    void importDryRunReturnsTheSummary() throws Exception {
        when(questionService.importQuestions(anyList(), anyBoolean())).thenReturn(ResponseEntity.ok(
                new ImportResult(true, 2, 1, 0, List.of(new ImportResult.ImportError(1, "NAT needs answerMin")),
                        "1 of 2 questions have errors; nothing was imported")));

        mvc.perform(post("/question/import?dryRun=true").header("X-User-Roles", "ROLE_ADMIN")
                        .contentType(MediaType.APPLICATION_JSON).content("[" + QUESTION + "," + QUESTION + "]"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.dryRun").value(true))
                .andExpect(jsonPath("$.errors[0].index").value(1))
                .andExpect(jsonPath("$.errors[0].message").value("NAT needs answerMin"));
        verify(questionService).importQuestions(anyList(), eq(true));
    }
}
