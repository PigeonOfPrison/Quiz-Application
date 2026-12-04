package com.Dolkara.quiz_service.service;

import com.Dolkara.quiz_service.Model.*;
import com.Dolkara.quiz_service.dao.QuizAttemptDao;
import com.Dolkara.quiz_service.dao.QuizAttemptItemDao;
import com.Dolkara.quiz_service.dao.QuizDao;
import com.Dolkara.quiz_service.feign.QuizInterface;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.kafka.core.KafkaTemplate;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.stream.IntStream;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.*;

/** Mistakes queue, per-question results and practice quizzes, with every collaborator mocked. */
class QuizRevisionTest {

    private final QuizDao quizDao = mock(QuizDao.class);
    private final QuizAttemptDao attemptDao = mock(QuizAttemptDao.class);
    private final QuizAttemptItemDao itemDao = mock(QuizAttemptItemDao.class);
    private final QuizInterface questions = mock(QuizInterface.class);
    @SuppressWarnings("unchecked")
    private final QuizService service = new QuizService(quizDao, attemptDao, itemDao, questions, mock(KafkaTemplate.class));

    private static QuizAttemptItem item(int questionId, boolean correct, long secondsAgo) {
        QuizAttemptItem i = new QuizAttemptItem();
        i.setQuestionId(questionId);
        i.setCorrect(correct);
        i.setAnsweredAt(Instant.now().minusSeconds(secondsAgo));
        return i;
    }

    private static Response response(int id, String chosen) {
        Response r = new Response();
        r.setId(id);
        r.setResponse(chosen);
        return r;
    }

    private static QuestionWrapper question(int id) {
        QuestionWrapper w = new QuestionWrapper();
        w.setId(id);
        return w;
    }

    @Test
    void aQuestionLeavesTheQueueOnceItsLatestAnswerIsRight() {
        // newest first: 1 was wrong twice then right; 2 right then wrong; 3 wrong once
        List<QuizAttemptItem> items = List.of(
                item(1, true, 10), item(2, false, 20), item(3, false, 30),
                item(1, false, 40), item(2, true, 50), item(1, false, 60));

        List<Mistake> m = QuizService.mistakes(items, 50);

        assertEquals(List.of(2, 3), m.stream().map(Mistake::questionId).toList());
        assertEquals(1, m.get(0).wrongCount());
    }

    @Test
    void wrongCountsEveryWrongAnswerAndLimitApplies() {
        List<QuizAttemptItem> items = List.of(item(7, false, 1), item(8, false, 2), item(7, false, 3));
        List<Mistake> m = QuizService.mistakes(items, 1);
        assertEquals(1, m.size());
        assertEquals(7, m.get(0).questionId());
        assertEquals(2, m.get(0).wrongCount());
    }

    @Test
    void submitStoresOneItemPerAnsweredQuestionForASignedInUser() {
        Quiz quiz = new Quiz("Q", "c", 3);
        quiz.setId(4);
        quiz.setQuestionIds(List.of(1, 2, 3));
        when(quizDao.findById(4)).thenReturn(java.util.Optional.of(quiz));
        when(questions.review(anyList())).thenReturn(ResponseEntity.ok(List.of(
                new ReviewItem(1, "MCQ", "2", List.of(2), null, null, "b", true, null, null),
                new ReviewItem(2, "MCQ", "1", List.of(3), null, null, "c", false, null, null),
                new ReviewItem(3, "NAT", null, List.of(), null, null, "5", false, null, null))));
        when(attemptDao.save(any())).thenAnswer(inv -> {
            QuizAttempt a = inv.getArgument(0);
            a.setId(99);
            return a;
        });

        service.calculateResult(4, List.of(response(1, "2"), response(2, "1")), null, 42L);

        @SuppressWarnings("unchecked")
        ArgumentCaptor<List<QuizAttemptItem>> saved = ArgumentCaptor.forClass(List.class);
        verify(itemDao).saveAll(saved.capture());
        assertEquals(2, saved.getValue().size(), "the skipped question has no item");
        assertEquals(99, saved.getValue().get(0).getAttemptId());
        assertEquals(42L, saved.getValue().get(1).getUserId());
        assertFalse(saved.getValue().get(1).isCorrect());
    }

    @Test
    void anonymousSubmitStoresNoItems() {
        Quiz quiz = new Quiz("Q", "c", 1);
        quiz.setId(4);
        when(quizDao.findById(4)).thenReturn(java.util.Optional.of(quiz));
        when(questions.review(anyList())).thenReturn(ResponseEntity.ok(List.of(
                new ReviewItem(1, "MCQ", "2", List.of(2), null, null, "b", true, null, null))));
        when(attemptDao.save(any())).thenAnswer(inv -> inv.getArgument(0));

        service.calculateResult(4, List.of(response(1, "2")), null, null);

        verify(itemDao, never()).saveAll(anyList());
    }

    @Test
    void practiceKeepsOrderDropsDuplicatesAndUnknownIdsAndIsOwned() {
        when(questions.getQuestionsFromId(List.of(5, 3, 9))).thenReturn(ResponseEntity.ok(List.of(question(5), question(3))));
        when(quizDao.findByOwnerIdOrderByIdDesc(42L)).thenReturn(List.of());

        ResponseEntity<?> res = service.createPractice(new PracticeRequest(List.of(5, 3, 5, 9), "  My mistakes "), 42L);

        assertEquals(HttpStatus.CREATED, res.getStatusCode());
        Quiz quiz = (Quiz) res.getBody();
        assertEquals(List.of(5, 3), quiz.getQuestionIds());
        assertEquals(2, quiz.getNumberOfQuestions());
        assertEquals(42L, quiz.getOwnerId());
        assertEquals("My mistakes", quiz.getTitle());
        assertNull(quiz.getDurationMinutes());
        assertFalse(quiz.isNegativeMarking());
    }

    @Test
    void practiceRejectsEmptyTooManyAndAllUnknown() {
        assertEquals(HttpStatus.BAD_REQUEST, service.createPractice(new PracticeRequest(List.of(), null), 1L).getStatusCode());
        List<Integer> many = IntStream.rangeClosed(1, 51).boxed().toList();
        assertEquals(HttpStatus.BAD_REQUEST, service.createPractice(new PracticeRequest(many, null), 1L).getStatusCode());

        when(questions.getQuestionsFromId(List.of(9))).thenReturn(ResponseEntity.ok(List.of()));
        assertEquals(HttpStatus.UNPROCESSABLE_ENTITY,
                service.createPractice(new PracticeRequest(List.of(9), null), 1L).getStatusCode());
        verify(quizDao, never()).save(any());
    }

    @Test
    void onlyTheNewestPracticeQuizzesAreKept() {
        when(questions.getQuestionsFromId(List.of(1))).thenReturn(ResponseEntity.ok(List.of(question(1))));
        List<Quiz> owned = new ArrayList<>();
        for (int i = 0; i < QuizService.KEEP_PRACTICE_QUIZZES + 2; i++) owned.add(new Quiz("p" + i, "Revision", 1));
        when(quizDao.findByOwnerIdOrderByIdDesc(7L)).thenReturn(owned);

        service.createPractice(new PracticeRequest(List.of(1), null), 7L);

        verify(quizDao).deleteAll(owned.subList(QuizService.KEEP_PRACTICE_QUIZZES, owned.size()));
    }

    @Test
    void theCatalogueAsksOnlyForQuizzesWithoutAnOwner() {
        when(quizDao.findByOwnerIdIsNull(any(org.springframework.data.domain.Sort.class))).thenReturn(List.of());
        service.getAllQuizzes();
        verify(quizDao).findByOwnerIdIsNull(any(org.springframework.data.domain.Sort.class));
        verify(quizDao, never()).findAll(any(org.springframework.data.domain.Sort.class));
    }
}
