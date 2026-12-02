package com.Dolkara.user_data.model;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;

/** Body of PUT /user/profile. Every field is optional; blank strings are stored as null. */
public record ProfileRequest(
        @Size(max = 100) String fullName,
        @Size(max = 150) String college,
        @Size(max = 100) String branch,
        @Min(1950) @Max(2100) Integer graduationYear,
        @Min(10) @Max(100) Integer age,
        @Size(max = 50) String targetExam,
        @Min(2000) @Max(2100) Integer targetYear,
        @Size(max = 500) String bio
) {
}
