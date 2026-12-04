package com.Dolkara.quiz_service.dao;

import com.Dolkara.quiz_service.Model.QuizAttemptItem;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface QuizAttemptItemDao extends JpaRepository<QuizAttemptItem, Integer> {

    /** Newest first, so the first row seen for a question is the latest answer to it. */
    List<QuizAttemptItem> findByUserIdOrderByAnsweredAtDescIdDesc(Long userId);
}
