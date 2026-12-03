package com.Dolkara.user_data.model;

import java.time.Instant;

/**
 * Profile as the frontend sees it: the stored fields plus username and email,
 * which belong to auth-service and arrive via the gateway's X-User-* headers.
 */
public record ProfileResponse(
        Long userId,
        String username,
        String email,
        String fullName,
        String college,
        String branch,
        Integer graduationYear,
        Integer age,
        String targetExam,
        Integer targetYear,
        String bio,
        String theme,
        Instant updatedAt
) {
    public static ProfileResponse of(UserProfile p, String username, String email) {
        return new ProfileResponse(p.getUserId(), username, email, p.getFullName(), p.getCollege(), p.getBranch(),
                p.getGraduationYear(), p.getAge(), p.getTargetExam(), p.getTargetYear(), p.getBio(), p.getTheme(), p.getUpdatedAt());
    }
}
