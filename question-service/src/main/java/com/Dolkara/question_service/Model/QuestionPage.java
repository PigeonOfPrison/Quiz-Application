package com.Dolkara.question_service.Model;

import java.util.List;

/** One page of GET /question/all (admin): full questions, answers included. page counts from 0. */
public record QuestionPage(List<Question> items, int page, int size, long total) {
}
