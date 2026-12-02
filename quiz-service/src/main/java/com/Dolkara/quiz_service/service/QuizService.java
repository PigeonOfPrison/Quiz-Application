package com.Dolkara.quiz_service.service;

import com.Dolkara.quiz_service.Model.*;
import com.Dolkara.quiz_service.dao.QuizAttemptDao;
import com.Dolkara.quiz_service.dao.QuizDao;
import com.Dolkara.quiz_service.feign.QuizInterface;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Optional;

@Service
public class QuizService {

    private static final Logger log = LoggerFactory.getLogger(QuizService.class);

    private final QuizDao quizDao;
    private final QuizAttemptDao attemptDao;
    private final QuizInterface qinterface;
    private final KafkaTemplate<String, Mail> kafkaTemplate;
    private final String SUBJECT;
    private final String BODY;

    @Autowired
    public QuizService(QuizDao quizDao, QuizAttemptDao attemptDao, QuizInterface qinterface, KafkaTemplate<String, Mail> kafkaTemplate) {
        this.quizDao = quizDao;
        this.attemptDao = attemptDao;
        this.qinterface = qinterface;
        this.kafkaTemplate = kafkaTemplate;
        SUBJECT = "Quiz Service Score";
        BODY = "Greetings %s ! You have scored %d out of %d in the quiz %s. Hope you continue using our service!";
    }

    public ResponseEntity<Quiz> createQuiz(String category, int numQ, String title) {
        List<Integer> questions = qinterface.getQuestionsForQuiz(category, numQ).getBody();
        if (questions == null || questions.isEmpty()) {
            return new ResponseEntity<>(null, HttpStatus.UNPROCESSABLE_ENTITY);
        }

        // numberOfQuestions reflects what was actually found, which can be fewer than asked for
        Quiz quiz = new Quiz(title, category, questions.size());
        quiz.setQuestionIds(questions);
        quizDao.save(quiz);

        return new ResponseEntity<>(quiz, HttpStatus.CREATED);
    }

    public ResponseEntity<List<QuizSummary>> getAllQuizzes() {
        List<QuizSummary> quizzes = quizDao.findAll(Sort.by(Sort.Direction.DESC, "id"))
                .stream()
                .map(QuizSummary::of)
                .toList();
        return new ResponseEntity<>(quizzes, HttpStatus.OK);
    }

    public ResponseEntity<QuizResponse> getQuizQuestions(Integer id) {
        Optional<Quiz> quiz = quizDao.findById(id);

        if(quiz.isPresent()) {
            List<Integer> questionIds = quiz.get().getQuestionIds();
            List<QuestionWrapper> questionWrappers = qinterface.getQuestionsFromId(questionIds).getBody();
            return new ResponseEntity<>(new QuizResponse(id, questionWrappers), HttpStatus.OK);
        }
        else return new ResponseEntity<>(null, HttpStatus.NOT_FOUND);
    }

    public ResponseEntity<SubmitResult> calculateResult(Integer id, List<Response> responses, String email, Long userId) {
        Optional<Quiz> found = quizDao.findById(id);
        if (found.isEmpty()) return new ResponseEntity<>(null, HttpStatus.NOT_FOUND);

        Quiz quiz = found.get();
        List<ReviewItem> review = responses.isEmpty() ? List.of() : qinterface.review(responses).getBody();
        if (review == null) review = List.of();

        int score = (int) review.stream().filter(ReviewItem::correct).count();
        int total = quiz.getQuestionIds() == null ? responses.size() : quiz.getQuestionIds().size();

        QuizAttempt attempt = attemptDao.save(new QuizAttempt(quiz, userId, score, total));

        // The score email is best-effort: a Kafka problem must not fail a submit
        // whose attempt is already saved.
        if (email != null && !email.isBlank()) {
            try {
                String body = BODY.formatted(email, score, total, quiz.getTitle());
                kafkaTemplate.send("mail", new Mail(email, SUBJECT, body));
            } catch (Exception e) {
                log.warn("Could not queue score email for attempt {}: {}", attempt.getId(), e.getMessage());
            }
        }

        return new ResponseEntity<>(new SubmitResult(attempt.getId(), score, total, review), HttpStatus.OK);
    }

    public ResponseEntity<List<QuizAttempt>> getAttempts(Long userId) {
        if (userId == null) return new ResponseEntity<>(List.of(), HttpStatus.OK);
        return new ResponseEntity<>(attemptDao.findByUserIdOrderBySubmittedAtDesc(userId), HttpStatus.OK);
    }

    public ResponseEntity<QuizResponse> getRandomQuizQuestions() {
        long count = quizDao.count();
        if (count == 0) return new ResponseEntity<>(null, HttpStatus.NOT_FOUND);

        int randomIndex = (int) (Math.random() * count);
        Quiz quiz = quizDao.findAll(PageRequest.of(randomIndex, 1))
                .getContent()
                .getFirst();

        if(quiz.getQuestionIds() == null || quiz.getQuestionIds().isEmpty()) {
            return new ResponseEntity<>(null, HttpStatus.NOT_FOUND);
        }

        return getQuizQuestions(quiz.getId());
    }
}
