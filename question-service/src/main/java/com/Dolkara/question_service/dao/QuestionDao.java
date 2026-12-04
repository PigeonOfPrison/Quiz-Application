package com.Dolkara.question_service.dao;


import com.Dolkara.question_service.Model.CategoryCount;
import com.Dolkara.question_service.Model.Question;
import com.Dolkara.question_service.Model.enums.Difficulty;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface QuestionDao extends JpaRepository<Question, Integer> {

    // using the maven dependency : spring-boot-starter-data-jpa
    // will create a personalised dao in the future

    List<Question> findByCategory(String category);

    List<Question> findByDifficulty(Difficulty difficulty);

    @Query(value = "SELECT q.id FROM question q where q.category=:category ORDER BY RANDOM() LIMIT :numQ", nativeQuery = true)
    List<Integer> findRandomQuestionsByCategory(String category, int numQ);

    /** Admin list. Empty strings mean "any": Postgres can't type a null string parameter in LOWER/CONCAT. */
    @Query("SELECT q FROM Question q WHERE (:category = '' OR q.category = :category) " +
           "AND (:text = '' OR LOWER(q.questionTitle) LIKE LOWER(CONCAT('%', :text, '%')))")
    Page<Question> search(String category, String text, Pageable pageable);

    @Query("SELECT q.category AS category, COUNT(q) AS count FROM Question q " +
           "WHERE q.category IS NOT NULL GROUP BY q.category ORDER BY q.category")
    List<CategoryCount> countByCategory();
}
