package com.Dolkara.user_data.model;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

/** POST /user/bookmarks */
public record BookmarkRequest(@NotNull @Positive Integer questionId) {
}
