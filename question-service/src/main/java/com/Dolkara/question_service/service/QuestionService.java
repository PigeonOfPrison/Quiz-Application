package com.Dolkara.question_service.service;


import com.Dolkara.question_service.Model.CategoryCount;
import com.Dolkara.question_service.Model.ImportResult;
import com.Dolkara.question_service.Model.QuestionPage;
import com.Dolkara.question_service.Model.Question;
import com.Dolkara.question_service.Model.ReviewItem;
import com.Dolkara.question_service.Model.QuestionWrapper;
import com.Dolkara.question_service.Model.Response;
import com.Dolkara.question_service.Model.TriviaRequest;
import feign.FeignException;
import com.Dolkara.question_service.Model.enums.Difficulty;
import com.Dolkara.question_service.dao.QuestionDao;
import com.Dolkara.question_service.feign.TriviaInterface;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

@Service
public class QuestionService {

    private final QuestionDao questionDao;
    private final TriviaInterface triviaInterface;

    @Autowired
    public QuestionService(QuestionDao questionDao, TriviaInterface triviaInterface) {
        this.questionDao = questionDao;
        this.triviaInterface = triviaInterface;
    }

    public ResponseEntity<List<Question>> getAllQuestions() {

        try {
            return new ResponseEntity<>(questionDao.findAll(), HttpStatus.OK);
        } catch (Exception e) {
            e.printStackTrace();
        }
        return new ResponseEntity<>(null, HttpStatus.BAD_REQUEST);
    }


    public ResponseEntity<List<Question>> getQuestionsByCategory(String category) {
        try {
            return new ResponseEntity<>(questionDao.findByCategory(category), HttpStatus.OK);
        } catch (Exception e) {
            e.printStackTrace();
        }
        return new ResponseEntity<>(null, HttpStatus.BAD_REQUEST);
    }

    public ResponseEntity<List<Question>> getQuestionsByDifficulty(Difficulty difficulty) {
        try {
            return new ResponseEntity<>(questionDao.findByDifficulty(difficulty), HttpStatus.OK);
        } catch (Exception e) {
            e.printStackTrace();
        }
        return new ResponseEntity<>(null, HttpStatus.BAD_REQUEST);
    }

    public ResponseEntity<String> addQuestion(Question question) {
        try {
            prepareForSave(question);
        } catch (IllegalArgumentException e) {
            return new ResponseEntity<>(e.getMessage(), HttpStatus.BAD_REQUEST);
        }
        try {
            questionDao.save(question);
            return new ResponseEntity<>("success", HttpStatus.CREATED);
        }
        catch (Exception e) {
            System.out.println(e.getMessage());
            return new ResponseEntity<>("failure", HttpStatus.INTERNAL_SERVER_ERROR);
        }
    }

    public ResponseEntity<List<Integer>> getQuestionsForQuiz(String category, Integer numQ) {
        List<Integer> questions = null;
        try {
            questions = questionDao.findRandomQuestionsByCategory(category, numQ);
        } catch (Exception e) {
            e.printStackTrace();
            return new ResponseEntity<>(null, HttpStatus.NO_CONTENT);
        }
        return new ResponseEntity<>(questions, HttpStatus.OK);
    }

    public ResponseEntity<List<QuestionWrapper>> getQuestionFromId(List<Integer> ids) {

        List<QuestionWrapper> wrappers = new ArrayList<>();
        List<Question> questions = new ArrayList<>();

        for(Integer id : ids) {
            Optional<Question> question = questionDao.findById(id);

            if(question.isPresent()) {
                wrappers.add(QuestionWrapper.of(question.get()));
            }
        }

        return new ResponseEntity<>(wrappers, HttpStatus.OK);
    }

    public ResponseEntity<Integer> calculateScore(List<Response> responses) {
        int score = 0;
        if(responses.isEmpty()) return new ResponseEntity<>(score, HttpStatus.NO_CONTENT);

        try {
            for (Response r : responses) {
                Optional<Question> question = questionDao.findById(r.getId());

                if(question.isPresent()) {
                    Question q = question.get();

                    if (AnswerKey.isCorrect(q, r.getResponse()))
                        score++;
                }
                else return new ResponseEntity<>(null, HttpStatus.NOT_FOUND);
            }
            return new ResponseEntity<>(score, HttpStatus.OK);
        }
        catch (Exception e) {
            return new ResponseEntity<>(null, HttpStatus.BAD_REQUEST);
        }
    }

    public ResponseEntity<List<CategoryCount>> getCategories() {
        return new ResponseEntity<>(questionDao.countByCategory(), HttpStatus.OK);
    }

    public ResponseEntity<List<ReviewItem>> reviewResponses(List<Response> responses) {
        List<ReviewItem> review = new ArrayList<>();

        for (Response r : responses) {
            if (r.getId() == null) continue;
            Optional<Question> question = questionDao.findById(r.getId());
            if (question.isEmpty()) continue;

            Question q = question.get();
            String chosen = r.getResponse();
            review.add(new ReviewItem(q.getId(), AnswerKey.typeOf(q), chosen, AnswerKey.correctOptions(q),
                    q.getAnswerMin(), q.getAnswerMax(), q.getAnswer(), AnswerKey.isCorrect(q, chosen),
                    q.getHint(), q.getExplanation()));
        }
        return new ResponseEntity<>(review, HttpStatus.OK);
    }

    public ResponseEntity<String> addQuestionInBulk(List<Question> questions) {
        if(!questions.isEmpty()) {
                try {
                    questions.forEach(QuestionService::prepareForSave);
                } catch (IllegalArgumentException e) {
                    return new ResponseEntity<>(e.getMessage(), HttpStatus.BAD_REQUEST);
                }
                questionDao.saveAll(questions);
                return new ResponseEntity<>("success", HttpStatus.CREATED);
        }
        else return new ResponseEntity<>("failure", HttpStatus.BAD_REQUEST);
    }

    public ResponseEntity<List<Question>> getRandomQuestions(TriviaRequest req) {
        try {
            List<Question> questions = triviaInterface.getTrivia(req);
            return new ResponseEntity<>(questions, HttpStatus.CREATED);
        }
        catch (FeignException e) {
            // Pass api-content-service's status on (429 = Open Trivia DB rate limit), not a blank 500
            return ResponseEntity.status(e.status() > 0 ? e.status() : 502).build();
        }
    }

    public ResponseEntity<List<Question>> refreshRandomQuestions(TriviaRequest req) {
        try {
            List<Question> questions = triviaInterface.refreshTrivia(req);
            return new ResponseEntity<>(questions, HttpStatus.CREATED);
        }
        catch (FeignException e) {
            // Pass api-content-service's status on (429 = Open Trivia DB rate limit), not a blank 500
            return ResponseEntity.status(e.status() > 0 ? e.status() : 502).build();
        }
    }

    // ---- Admin (B4) ----

    /** Newest first. page counts from 0; size is capped at 100. */
    public QuestionPage listQuestions(int page, int size, String category, String text) {
        int p = Math.max(page, 0);
        int s = Math.min(Math.max(size, 1), 100);
        Page<Question> result = questionDao.search(
                category == null ? "" : category.trim(),
                text == null ? "" : text.trim(),
                PageRequest.of(p, s, Sort.by(Sort.Direction.DESC, "id")));
        return new QuestionPage(result.getContent(), p, s, result.getTotalElements());
    }

    /** 200 with the saved question, 400 with the reason, or 404. */
    public ResponseEntity<?> updateQuestion(int id, Question question) {
        if (!questionDao.existsById(id)) return ResponseEntity.status(HttpStatus.NOT_FOUND).body("no question " + id);
        question.setId(id);
        try {
            prepareForSave(question);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
        return ResponseEntity.ok(questionDao.save(question));
    }

    /**
     * Quizzes keep the ids of their questions; a deleted one is left out when the
     * quiz is played (getQuestionFromId skips missing ids).
     */
    public ResponseEntity<Void> deleteQuestion(int id) {
        if (!questionDao.existsById(id)) return ResponseEntity.notFound().build();
        questionDao.deleteById(id);
        return ResponseEntity.noContent().build();
    }

    /**
     * Validates every question; saves all of them only when none has an error and
     * dryRun is false. Ids in the payload are ignored: import always creates.
     */
    public ResponseEntity<ImportResult> importQuestions(List<Question> questions, boolean dryRun) {
        List<ImportResult.ImportError> errors = new ArrayList<>();
        for (int i = 0; i < questions.size(); i++) {
            Question q = questions.get(i);
            if (q == null) {
                errors.add(new ImportResult.ImportError(i, "empty entry"));
                continue;
            }
            q.setId(null);
            try {
                prepareForSave(q);
            } catch (IllegalArgumentException e) {
                errors.add(new ImportResult.ImportError(i, e.getMessage()));
            }
        }
        int total = questions.size();
        int valid = total - errors.size();
        if (total == 0)
            return ResponseEntity.badRequest().body(new ImportResult(dryRun, 0, 0, 0, errors, "nothing to import"));
        if (!errors.isEmpty()) {
            String message = errors.size() + " of " + total + " questions have errors; nothing was imported";
            ImportResult r = new ImportResult(dryRun, total, valid, 0, errors, message);
            return dryRun ? ResponseEntity.ok(r) : ResponseEntity.badRequest().body(r);
        }
        if (dryRun)
            return ResponseEntity.ok(new ImportResult(true, total, valid, 0, errors, total + " questions are ready to import"));
        questionDao.saveAll(questions);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(new ImportResult(false, total, valid, total, errors, total + " questions imported"));
    }

    /**
     * AnswerKey.normalise plus the checks the table would otherwise fail on with a 500:
     * difficulty is required, category fits VARCHAR(45), each option and the display
     * answer fit VARCHAR(255) (a long MSQ answer is shortened; it is display text only).
     */
    static void prepareForSave(Question q) {
        AnswerKey.normalise(q);
        if (q.getDifficulty() == null)
            throw new IllegalArgumentException("difficulty is required (easy, medium, hard or insane)");
        if (q.getCategory() != null) {
            q.setCategory(q.getCategory().trim());
            if (q.getCategory().isEmpty()) q.setCategory(null);
            else if (q.getCategory().length() > 45)
                throw new IllegalArgumentException("category is longer than 45 characters");
        }
        String[] options = {q.getOption1(), q.getOption2(), q.getOption3(), q.getOption4()};
        for (int i = 0; i < options.length; i++) {
            if (options[i] != null && options[i].length() > 255)
                throw new IllegalArgumentException("option" + (i + 1) + " is longer than 255 characters");
        }
        if (q.getAnswer() != null && q.getAnswer().length() > 255)
            q.setAnswer(q.getAnswer().substring(0, 254) + "…");
        if (q.getHint() != null && q.getHint().isBlank()) q.setHint(null);
        if (q.getExplanation() != null && q.getExplanation().isBlank()) q.setExplanation(null);
    }
}
