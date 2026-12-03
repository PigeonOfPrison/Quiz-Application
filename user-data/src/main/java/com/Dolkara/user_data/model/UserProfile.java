package com.Dolkara.user_data.model;

import jakarta.persistence.*;

import java.time.Instant;

@Entity
@Table(name = "user_profile")
public class UserProfile {

    @Id
    @Column(name = "user_id")
    private Long userId;

    @Column(name = "full_name")
    private String fullName;

    @Column(name = "college")
    private String college;

    @Column(name = "branch")
    private String branch;

    @Column(name = "graduation_year")
    private Integer graduationYear;

    @Column(name = "age")
    private Integer age;

    @Column(name = "target_exam")
    private String targetExam;

    @Column(name = "target_year")
    private Integer targetYear;

    @Column(name = "bio")
    private String bio;

    @Column(name = "theme")
    private String theme;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected UserProfile() {
    }

    public UserProfile(Long userId) {
        this.userId = userId;
        this.updatedAt = Instant.now();
    }

    public void apply(ProfileRequest r) {
        this.fullName = blankToNull(r.fullName());
        this.college = blankToNull(r.college());
        this.branch = blankToNull(r.branch());
        this.graduationYear = r.graduationYear();
        this.age = r.age();
        this.targetExam = blankToNull(r.targetExam());
        this.targetYear = r.targetYear();
        this.bio = blankToNull(r.bio());
        this.updatedAt = Instant.now();
    }

    /** null clears the saved theme (the browser then follows the system setting). */
    public void setTheme(String theme) {
        this.theme = blankToNull(theme);
        this.updatedAt = Instant.now();
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }

    public Long getUserId() { return userId; }
    public String getFullName() { return fullName; }
    public String getCollege() { return college; }
    public String getBranch() { return branch; }
    public Integer getGraduationYear() { return graduationYear; }
    public Integer getAge() { return age; }
    public String getTargetExam() { return targetExam; }
    public Integer getTargetYear() { return targetYear; }
    public String getBio() { return bio; }
    public String getTheme() { return theme; }
    public Instant getUpdatedAt() { return updatedAt; }
}
