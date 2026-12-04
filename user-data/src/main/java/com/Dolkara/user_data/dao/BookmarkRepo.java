package com.Dolkara.user_data.dao;

import com.Dolkara.user_data.model.Bookmark;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface BookmarkRepo extends JpaRepository<Bookmark, Integer> {

    List<Bookmark> findByUserIdOrderByCreatedAtDescIdDesc(Long userId);

    Optional<Bookmark> findByUserIdAndQuestionId(Long userId, Integer questionId);

    long deleteByUserIdAndQuestionId(Long userId, Integer questionId);
}
