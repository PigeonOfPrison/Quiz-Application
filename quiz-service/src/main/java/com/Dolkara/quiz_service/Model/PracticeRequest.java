package com.Dolkara.quiz_service.Model;

import java.util.List;

/** POST /quiz/practice: questions to practise (1-50 ids) and an optional title. */
public record PracticeRequest(List<Integer> questionIds, String title) {
}
