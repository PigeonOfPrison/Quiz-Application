package com.Dolkara.question_service.Model;

/** Spring Data projection for GET /question/categories. */
public interface CategoryCount {
    String getCategory();
    Long getCount();
}
