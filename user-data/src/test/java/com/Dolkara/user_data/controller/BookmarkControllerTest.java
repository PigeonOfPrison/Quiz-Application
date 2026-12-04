package com.Dolkara.user_data.controller;

import com.Dolkara.user_data.dao.BookmarkRepo;
import com.Dolkara.user_data.model.Bookmark;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.util.List;
import java.util.Optional;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Web layer only: identity header, idempotent add, JSON shape. The repository is mocked. */
@WebMvcTest(BookmarkController.class)
class BookmarkControllerTest {

    @Autowired
    MockMvc mvc;

    @MockitoBean
    BookmarkRepo repo;

    // ProfileController shares the slice
    @MockitoBean
    com.Dolkara.user_data.dao.UserProfileRepo profiles;

    @Test
    void everyCallNeedsTheIdentityHeader() throws Exception {
        mvc.perform(get("/user/bookmarks")).andExpect(status().isUnauthorized());
        mvc.perform(post("/user/bookmarks").contentType(MediaType.APPLICATION_JSON).content("{\"questionId\":3}"))
                .andExpect(status().isUnauthorized());
        mvc.perform(delete("/user/bookmarks/3")).andExpect(status().isUnauthorized());
    }

    @Test
    void listShowsQuestionIdsButNotTheUser() throws Exception {
        when(repo.findByUserIdOrderByCreatedAtDescIdDesc(5L)).thenReturn(List.of(new Bookmark(5L, 9)));

        mvc.perform(get("/user/bookmarks").header("X-User-ID", "5"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].questionId").value(9))
                .andExpect(jsonPath("$[0].createdAt").exists())
                .andExpect(jsonPath("$[0].userId").doesNotExist());
    }

    @Test
    void addIsIdempotent() throws Exception {
        when(repo.findByUserIdAndQuestionId(5L, 9)).thenReturn(Optional.empty());
        when(repo.save(any())).thenAnswer(inv -> inv.getArgument(0));
        mvc.perform(post("/user/bookmarks").header("X-User-ID", "5")
                        .contentType(MediaType.APPLICATION_JSON).content("{\"questionId\":9}"))
                .andExpect(status().isCreated());

        when(repo.findByUserIdAndQuestionId(5L, 10)).thenReturn(Optional.of(new Bookmark(5L, 10)));
        mvc.perform(post("/user/bookmarks").header("X-User-ID", "5")
                        .contentType(MediaType.APPLICATION_JSON).content("{\"questionId\":10}"))
                .andExpect(status().isOk());
    }

    @Test
    void invalidQuestionIdIs400() throws Exception {
        mvc.perform(post("/user/bookmarks").header("X-User-ID", "5")
                        .contentType(MediaType.APPLICATION_JSON).content("{\"questionId\":0}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").exists());
        verify(repo, never()).save(any());
    }

    @Test
    void removeDeletesOnlyTheCallersBookmark() throws Exception {
        mvc.perform(delete("/user/bookmarks/9").header("X-User-ID", "5")).andExpect(status().isNoContent());
        verify(repo).deleteByUserIdAndQuestionId(5L, 9);
    }
}
