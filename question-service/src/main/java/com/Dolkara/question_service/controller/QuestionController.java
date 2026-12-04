package com.Dolkara.question_service.controller;


import com.Dolkara.question_service.Model.CategoryCount;
import com.Dolkara.question_service.Model.Question;
import com.Dolkara.question_service.Model.QuestionWrapper;
import com.Dolkara.question_service.Model.Response;
import com.Dolkara.question_service.Model.ReviewItem;
import com.Dolkara.question_service.Model.TriviaRequest;
import com.Dolkara.question_service.Model.enums.Difficulty;
import com.Dolkara.question_service.service.QuestionService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.env.Environment;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Arrays;
import java.util.List;

@RestController
@RequestMapping("/question")
//@RequiredArgsConstructor : lombok annotation ; automatically creates constructors (for private final)
public class QuestionController {

    private final QuestionService questionService;
    private final Environment env;

    @Autowired
    public QuestionController(QuestionService questionService, Environment env) {
        this.questionService = questionService;
        this.env = env;
    }

    @GetMapping("allQuestions")
    public ResponseEntity<List<Question>> getAllQuestions() {
        return questionService.getAllQuestions();
    }

    @GetMapping("category/{category}")
    public ResponseEntity<List<Question>> getQuestionsByCategory(@PathVariable String category) {
        return questionService.getQuestionsByCategory(category);
    }

    @GetMapping("difficulty/{difficulty}")
    public ResponseEntity<List<Question>> getQuestionsByDifficulty(@PathVariable Difficulty difficulty) {
        return questionService.getQuestionsByDifficulty(difficulty);

    }

    @GetMapping("categories")
    public ResponseEntity<List<CategoryCount>> getCategories() {
        return questionService.getCategories();
    }

    @PostMapping("create")
    public ResponseEntity<String> createQuestion(@RequestBody Question question,
                                                 @RequestHeader(value = "X-User-Roles", required = false) String roles) {
        if (!isAdmin(roles)) return new ResponseEntity<>("admin role required", HttpStatus.FORBIDDEN);
        return questionService.addQuestion(question);
    }

    @PostMapping("/createAll")
    public ResponseEntity<String> bulkCreateQuestion(@RequestBody List<Question> questions,
                                                     @RequestHeader(value = "X-User-Roles", required = false) String roles) {
        if (!isAdmin(roles)) return new ResponseEntity<>("admin role required", HttpStatus.FORBIDDEN);
        return questionService.addQuestionInBulk(questions);
    }

    // ---- Admin (B4): the full question bank, answers included ----

    @GetMapping("all")
    public ResponseEntity<?> listQuestions(@RequestParam(defaultValue = "0") int page,
                                           @RequestParam(defaultValue = "20") int size,
                                           @RequestParam(required = false) String category,
                                           @RequestParam(required = false) String q,
                                           @RequestHeader(value = "X-User-Roles", required = false) String roles) {
        if (!isAdmin(roles)) return forbidden();
        return ResponseEntity.ok(questionService.listQuestions(page, size, category, q));
    }

    @PutMapping("{id}")
    public ResponseEntity<?> updateQuestion(@PathVariable int id, @RequestBody Question question,
                                            @RequestHeader(value = "X-User-Roles", required = false) String roles) {
        if (!isAdmin(roles)) return forbidden();
        return questionService.updateQuestion(id, question);
    }

    @DeleteMapping("{id}")
    public ResponseEntity<?> deleteQuestion(@PathVariable int id,
                                            @RequestHeader(value = "X-User-Roles", required = false) String roles) {
        if (!isAdmin(roles)) return forbidden();
        return questionService.deleteQuestion(id);
    }

    /** JSON array of questions. dryRun=true validates without saving. */
    @PostMapping("import")
    public ResponseEntity<?> importQuestions(@RequestBody List<Question> questions,
                                             @RequestParam(defaultValue = "false") boolean dryRun,
                                             @RequestHeader(value = "X-User-Roles", required = false) String roles) {
        if (!isAdmin(roles)) return forbidden();
        return questionService.importQuestions(questions, dryRun);
    }

    private static ResponseEntity<String> forbidden() {
        return new ResponseEntity<>("admin role required", HttpStatus.FORBIDDEN);
    }

    @PostMapping("review")
    public ResponseEntity<List<ReviewItem>> reviewResponses(@RequestBody List<Response> responses) {
        return questionService.reviewResponses(responses);
    }

    // The gateway's JwtFilter copies the token's roles into X-User-Roles (comma separated).
    private static boolean isAdmin(String roles) {
        if (roles == null) return false;
        return Arrays.stream(roles.split(",")).map(String::trim).anyMatch("ROLE_ADMIN"::equals);
    }

    @GetMapping("get/random")
    public ResponseEntity<List<Question>> createRandomQuestions(TriviaRequest req) {
        return questionService.getRandomQuestions(req);
    }

    @GetMapping("get/random/refresh")
    public ResponseEntity<List<Question>> refreshRandomQuestions(TriviaRequest req) {
        return questionService.refreshRandomQuestions(req);
    }

    @GetMapping("generate")
    public ResponseEntity<List<Integer>> getQuestionsForQuiz(@RequestParam String category, @RequestParam Integer numQ) {
        return questionService.getQuestionsForQuiz(category, numQ);
    }

    @PostMapping("getQuestions")
    public ResponseEntity<List<QuestionWrapper>> getQuestionsFromId(@RequestBody List<Integer> ids) {
        System.out.println(env.getProperty("local.server.port"));
        return questionService.getQuestionFromId(ids);
    }

    @PostMapping("/getScore")
    public ResponseEntity<Integer> getScore(@RequestBody List<Response> responses) {
        return questionService.calculateScore(responses);
    }



}
