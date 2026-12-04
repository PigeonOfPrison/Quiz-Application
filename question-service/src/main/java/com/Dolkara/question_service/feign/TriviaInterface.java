package com.Dolkara.question_service.feign;

import com.Dolkara.question_service.Model.Question;
import com.Dolkara.question_service.Model.TriviaRequest;
import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.cloud.openfeign.SpringQueryMap;
import org.springframework.web.bind.annotation.GetMapping;

import java.util.List;

@FeignClient("API-CONTENT-SERVICE")
public interface TriviaInterface {

    // TriviaController is mapped under /trivia, and its params are read from the
    // query string, so the request object must be expanded with @SpringQueryMap.
    @GetMapping("trivia/get")
    List<Question> getTrivia(@SpringQueryMap TriviaRequest req);

    @GetMapping("trivia/refresh")
    List<Question> refreshTrivia(@SpringQueryMap TriviaRequest req);
}
