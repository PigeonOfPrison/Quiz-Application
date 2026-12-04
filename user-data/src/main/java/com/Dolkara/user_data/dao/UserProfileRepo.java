package com.Dolkara.user_data.dao;

import com.Dolkara.user_data.model.UserProfile;
import org.springframework.data.jpa.repository.JpaRepository;

public interface UserProfileRepo extends JpaRepository<UserProfile, Long> {
}
