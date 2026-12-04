package com.Dolkara.quiz_service.dao;

import com.Dolkara.quiz_service.Model.QuizAttempt;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface QuizAttemptDao extends JpaRepository<QuizAttempt, Integer> {

    List<QuizAttempt> findByUserIdOrderBySubmittedAtDesc(Long userId);
}
