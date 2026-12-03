package com.Dolkara.user_data.model;

import jakarta.validation.constraints.Pattern;

/** Body of PUT /user/profile/theme. A theme id such as "graphite"; null or blank clears it. */
public record ThemeRequest(@Pattern(regexp = "^[a-z0-9-]{0,32}$", message = "must be a theme id") String theme) {
}
