package com.Dolkara.quiz_service.dao;

import com.Dolkara.quiz_service.Model.Quiz;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface QuizDao extends JpaRepository<Quiz, Integer> {

    // The catalogue: quizzes without an owner (practice quizzes have one)
    List<Quiz> findByOwnerIdIsNull(Sort sort);

    long countByOwnerIdIsNull();

    Page<Quiz> findByOwnerIdIsNull(Pageable pageable);

    List<Quiz> findByOwnerIdOrderByIdDesc(Long ownerId);
}
