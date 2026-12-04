package com.Dolkara.quiz_service.service;

import com.Dolkara.quiz_service.Model.*;
import com.Dolkara.quiz_service.dao.QuizAttemptDao;
import com.Dolkara.quiz_service.dao.QuizAttemptItemDao;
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

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

@Service
public class QuizService {

    private static final Logger log = LoggerFactory.getLogger(QuizService.class);

    /** Longest time limit a quiz may have, in minutes. */
    public static final int MAX_DURATION_MINUTES = 600;
    /** Most questions in one practice quiz. */
    public static final int MAX_PRACTICE_QUESTIONS = 50;
    /** Practice quizzes kept per user; older ones are deleted when a new one is made. */
    static final int KEEP_PRACTICE_QUIZZES = 10;

    private final QuizDao quizDao;
    private final QuizAttemptDao attemptDao;
    private final QuizAttemptItemDao itemDao;
    private final QuizInterface qinterface;
    private final KafkaTemplate<String, Mail> kafkaTemplate;
    private final String SUBJECT;
    private final String BODY;

    @Autowired
    public QuizService(QuizDao quizDao, QuizAttemptDao attemptDao, QuizAttemptItemDao itemDao,
                       QuizInterface qinterface, KafkaTemplate<String, Mail> kafkaTemplate) {
        this.quizDao = quizDao;
        this.attemptDao = attemptDao;
        this.itemDao = itemDao;
        this.qinterface = qinterface;
        this.kafkaTemplate = kafkaTemplate;
        SUBJECT = "Your DotAim quiz score";
        BODY = "Greetings %s ! You have scored %s out of %d in the quiz %s. Hope you continue using our service!";
    }

    public ResponseEntity<Quiz> createQuiz(QuizDto dto) {
        Integer duration = dto.getDurationMinutes();
        if (duration != null && (duration < 1 || duration > MAX_DURATION_MINUTES)) {
            return new ResponseEntity<>(null, HttpStatus.BAD_REQUEST);
        }

        List<Integer> questions = qinterface.getQuestionsForQuiz(dto.getCategory(), dto.getNumQ()).getBody();
        if (questions == null || questions.isEmpty()) {
            return new ResponseEntity<>(null, HttpStatus.UNPROCESSABLE_ENTITY);
        }

        // numberOfQuestions reflects what was actually found, which can be fewer than asked for
        Quiz quiz = new Quiz(dto.getTitle(), dto.getCategory(), questions.size());
        quiz.setQuestionIds(questions);
        quiz.setDurationMinutes(duration);
        quiz.setNegativeMarking(dto.isNegativeMarking());
        quizDao.save(quiz);

        return new ResponseEntity<>(quiz, HttpStatus.CREATED);
    }

    public ResponseEntity<List<QuizSummary>> getAllQuizzes() {
        List<QuizSummary> quizzes = quizDao.findByOwnerIdIsNull(Sort.by(Sort.Direction.DESC, "id"))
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
            return new ResponseEntity<>(new QuizResponse(quiz.get(), questionWrappers), HttpStatus.OK);
        }
        else return new ResponseEntity<>(null, HttpStatus.NOT_FOUND);
    }

    public ResponseEntity<SubmitResult> calculateResult(Integer id, List<Response> responses, String email, Long userId) {
        Optional<Quiz> found = quizDao.findById(id);
        if (found.isEmpty()) return new ResponseEntity<>(null, HttpStatus.NOT_FOUND);

        Quiz quiz = found.get();
        List<ReviewItem> review = responses.isEmpty() ? List.of() : qinterface.review(responses).getBody();
        if (review == null) review = List.of();

        int correct = (int) review.stream().filter(ReviewItem::correct).count();
        // Skipped questions (no choice) cost nothing, even under negative marking
        int wrong = (int) review.stream().filter(ReviewItem::wrong).count();
        // and, as in GATE, only wrong MCQ answers do: MSQ and NAT have no negative marks
        int penalised = (int) review.stream().filter(ReviewItem::penalised).count();
        BigDecimal score = marks(correct, penalised, quiz.isNegativeMarking());
        int total = quiz.getQuestionIds() == null ? responses.size() : quiz.getQuestionIds().size();

        QuizAttempt attempt = attemptDao.save(new QuizAttempt(quiz, userId, score, correct, wrong, total));
        // Per-question results feed the mistakes queue; anonymous attempts have no queue
        if (userId != null) {
            List<QuizAttemptItem> items = review.stream()
                    .filter(r -> r.id() != null && r.chosen() != null && !r.chosen().isBlank())
                    .map(r -> new QuizAttemptItem(attempt, r.id(), r.correct()))
                    .toList();
            if (!items.isEmpty()) itemDao.saveAll(items);
        }

        // The score email is best-effort: a Kafka problem must not fail a submit
        // whose attempt is already saved.
        if (email != null && !email.isBlank()) {
            try {
                String body = BODY.formatted(email, score.stripTrailingZeros().toPlainString(), total, quiz.getTitle());
                kafkaTemplate.send("mail", new Mail(email, SUBJECT, body));
            } catch (Exception e) {
                log.warn("Could not queue score email for attempt {}: {}", attempt.getId(), e.getMessage());
            }
        }

        return new ResponseEntity<>(new SubmitResult(attempt.getId(), score, total, correct, wrong,
                quiz.isNegativeMarking(), review), HttpStatus.OK);
    }

    /** Marks to 2 decimals: +1 per correct answer, and -1/3 per penalised (wrong MCQ) one under negative marking. */
    static BigDecimal marks(int correct, int wrong, boolean negativeMarking) {
        if (!negativeMarking) return BigDecimal.valueOf(correct).setScale(2, RoundingMode.UNNECESSARY);
        return BigDecimal.valueOf(3L * correct - wrong).divide(BigDecimal.valueOf(3), 2, RoundingMode.HALF_UP);
    }

    public ResponseEntity<List<QuizAttempt>> getAttempts(Long userId) {
        if (userId == null) return new ResponseEntity<>(List.of(), HttpStatus.OK);
        return new ResponseEntity<>(attemptDao.findByUserIdOrderBySubmittedAtDesc(userId), HttpStatus.OK);
    }

    public ResponseEntity<QuizResponse> getRandomQuizQuestions() {
        long count = quizDao.countByOwnerIdIsNull();
        if (count == 0) return new ResponseEntity<>(null, HttpStatus.NOT_FOUND);

        int randomIndex = (int) (Math.random() * count);
        Quiz quiz = quizDao.findByOwnerIdIsNull(PageRequest.of(randomIndex, 1))
                .getContent()
                .getFirst();

        if(quiz.getQuestionIds() == null || quiz.getQuestionIds().isEmpty()) {
            return new ResponseEntity<>(null, HttpStatus.NOT_FOUND);
        }

        return getQuizQuestions(quiz.getId());
    }

    // ---- Revision ----

    /** Questions whose latest answer by this user was wrong, most recent first. */
    public List<Mistake> getMistakes(Long userId, int limit) {
        return mistakes(itemDao.findByUserIdOrderByAnsweredAtDescIdDesc(userId), Math.min(Math.max(limit, 1), 200));
    }

    /** items newest first. A question leaves the queue once its latest answer is right. */
    static List<Mistake> mistakes(List<QuizAttemptItem> items, int limit) {
        Map<Integer, QuizAttemptItem> latest = new LinkedHashMap<>();
        Map<Integer, Integer> wrongCounts = new LinkedHashMap<>();
        for (QuizAttemptItem item : items) {
            latest.putIfAbsent(item.getQuestionId(), item);
            if (!item.isCorrect()) wrongCounts.merge(item.getQuestionId(), 1, Integer::sum);
        }
        List<Mistake> out = new ArrayList<>();
        for (QuizAttemptItem last : latest.values()) {
            if (last.isCorrect()) continue;
            out.add(new Mistake(last.getQuestionId(), wrongCounts.get(last.getQuestionId()), last.getAnsweredAt()));
            if (out.size() == limit) break;
        }
        return out;
    }

    /**
     * Builds a personal, untimed quiz from the given question ids (in that order,
     * duplicates and unknown ids dropped). It is owned by the user, so it stays out
     * of the catalogue; only the newest KEEP_PRACTICE_QUIZZES are kept.
     */
    public ResponseEntity<?> createPractice(PracticeRequest request, Long userId) {
        if (request == null || request.questionIds() == null || request.questionIds().isEmpty())
            return ResponseEntity.badRequest().body(Map.of("error", "questionIds is required"));
        Set<Integer> wanted = new LinkedHashSet<>();
        for (Integer id : request.questionIds()) if (id != null) wanted.add(id);
        if (wanted.size() > MAX_PRACTICE_QUESTIONS)
            return ResponseEntity.badRequest().body(Map.of("error", "at most " + MAX_PRACTICE_QUESTIONS + " questions"));

        List<QuestionWrapper> found = qinterface.getQuestionsFromId(List.copyOf(wanted)).getBody();
        List<Integer> ids = found == null ? List.of() : found.stream().map(QuestionWrapper::getId).toList();
        if (ids.isEmpty())
            return ResponseEntity.unprocessableEntity().body(Map.of("error", "none of these questions exist"));

        String title = request.title() == null || request.title().isBlank() ? "Practice" : request.title().trim();
        if (title.length() > 255) title = title.substring(0, 255);
        Quiz quiz = new Quiz(title, "Revision", ids.size());
        quiz.setQuestionIds(new ArrayList<>(ids));
        quiz.setOwnerId(userId);
        quizDao.save(quiz);

        List<Quiz> owned = quizDao.findByOwnerIdOrderByIdDesc(userId);
        if (owned.size() > KEEP_PRACTICE_QUIZZES) quizDao.deleteAll(owned.subList(KEEP_PRACTICE_QUIZZES, owned.size()));

        return new ResponseEntity<>(quiz, HttpStatus.CREATED);
    }
}
