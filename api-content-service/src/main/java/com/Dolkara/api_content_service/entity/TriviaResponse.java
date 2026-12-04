package com.Dolkara.api_content_service.entity;

import lombok.AllArgsConstructor;
import com.fasterxml.jackson.databind.PropertyNamingStrategies;
import com.fasterxml.jackson.databind.annotation.JsonNaming;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

// Open Trivia DB sends snake_case (correct_answer, incorrect_answers, response_code).
@JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
@Data
@AllArgsConstructor
@NoArgsConstructor
public class TriviaResponse {

    private Integer responseCode;
    private List<TriviaQuestion> results;
}
