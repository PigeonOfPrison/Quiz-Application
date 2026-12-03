package com.Dolkara.user_data.controller;

import com.Dolkara.user_data.dao.UserProfileRepo;
import com.Dolkara.user_data.model.ProfileRequest;
import com.Dolkara.user_data.model.UserProfile;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.util.Optional;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Web layer only: identity headers, validation and JSON shape. The repository is mocked. */
@WebMvcTest(ProfileController.class)
class ProfileControllerTest {

    @Autowired
    MockMvc mvc;

    @MockitoBean
    UserProfileRepo repo;

    @Test
    void missingIdentityHeaderIs401() throws Exception {
        mvc.perform(get("/user/profile"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.error").value("Missing user identity"));
    }

    @Test
    void newUserGetsAnEmptyProfileWithIdentityFromHeaders() throws Exception {
        when(repo.findById(5L)).thenReturn(Optional.empty());

        mvc.perform(get("/user/profile")
                        .header("X-User-ID", "5")
                        .header("X-User-Name", "ana")
                        .header("X-User-Email", "ana@example.com"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.userId").value(5))
                .andExpect(jsonPath("$.username").value("ana"))
                .andExpect(jsonPath("$.fullName").doesNotExist())
                .andExpect(jsonPath("$.theme").doesNotExist());
    }

    @Test
    void outOfRangeAgeIsRejected() throws Exception {
        mvc.perform(put("/user/profile")
                        .header("X-User-ID", "5")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"age\":7}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("age must be greater than or equal to 10"));
        verify(repo, never()).save(any());
    }

    @Test
    void themeIsSavedWithoutTouchingOtherFields() throws Exception {
        UserProfile existing = new UserProfile(5L);
        existing.apply(new ProfileRequest("Ana Rao", null, null, null, 21, null, null, null));
        when(repo.findById(5L)).thenReturn(Optional.of(existing));
        when(repo.save(any())).thenAnswer(inv -> inv.getArgument(0));

        mvc.perform(put("/user/profile/theme")
                        .header("X-User-ID", "5")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"theme\":\"nord\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.theme").value("nord"))
                .andExpect(jsonPath("$.fullName").value("Ana Rao"))
                .andExpect(jsonPath("$.age").value(21));
    }

    @Test
    void invalidThemeIdIsRejected() throws Exception {
        mvc.perform(put("/user/profile/theme")
                        .header("X-User-ID", "5")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"theme\":\"<script>\"}"))
                .andExpect(status().isBadRequest());
        verify(repo, never()).save(any());
    }
}
