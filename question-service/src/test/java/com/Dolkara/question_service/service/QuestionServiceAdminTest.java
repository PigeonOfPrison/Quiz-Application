package com.Dolkara.question_service.service;

import com.Dolkara.question_service.Model.ImportResult;
import com.Dolkara.question_service.Model.Question;
import com.Dolkara.question_service.Model.enums.Difficulty;
import com.Dolkara.question_service.Model.enums.QuestionType;
import com.Dolkara.question_service.dao.QuestionDao;
import com.Dolkara.question_service.feign.TriviaInterface;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** Import, update and the column checks, with the DAO mocked. */
class QuestionServiceAdminTest {

    private final QuestionDao dao = mock(QuestionDao.class);
    private final QuestionService service = new QuestionService(dao, mock(TriviaInterface.class));

    private static Question mcq() {
        Question q = new Question();
        q.setId(99);
        q.setDifficulty(Difficulty.easy);
        q.setCategory("  Demo  ");
        q.setQuestionTitle("Pick a");
        q.setOption1("a");
        q.setOption2("b");
        q.setOption3("c");
        q.setOption4("d");
        q.setAnswerOptions("1");
        return q;
    }

    private static Question natWithoutAnswer() {
        Question q = new Question();
        q.setType(QuestionType.NAT);
        q.setDifficulty(Difficulty.easy);
        q.setQuestionTitle("2 + 2?");
        return q;
    }

    @Test
    void importWithAnErrorSavesNothingAndNamesTheRow() {
        ResponseEntity<ImportResult> res = service.importQuestions(List.of(mcq(), natWithoutAnswer()), false);

        assertEquals(HttpStatus.BAD_REQUEST, res.getStatusCode());
        assertEquals(0, res.getBody().created());
        assertEquals(1, res.getBody().errors().get(0).index());
        assertEquals("NAT needs answerMin", res.getBody().errors().get(0).message());
        verify(dao, never()).saveAll(anyList());
    }

    @Test
    void dryRunValidatesWithoutSaving() {
        ResponseEntity<ImportResult> res = service.importQuestions(List.of(mcq()), true);

        assertEquals(HttpStatus.OK, res.getStatusCode());
        assertEquals(1, res.getBody().valid());
        verify(dao, never()).saveAll(anyList());
    }

    @Test
    void importCreatesNewRowsIgnoringIdsAndTrimsCategory() {
        Question q = mcq();
        ResponseEntity<ImportResult> res = service.importQuestions(List.of(q), false);

        assertEquals(HttpStatus.CREATED, res.getStatusCode());
        assertEquals(1, res.getBody().created());
        assertEquals(null, q.getId());
        assertEquals("Demo", q.getCategory());
        verify(dao).saveAll(anyList());
    }

    @Test
    void updateOfAMissingQuestionIs404() {
        when(dao.existsById(5)).thenReturn(false);
        assertEquals(HttpStatus.NOT_FOUND, service.updateQuestion(5, mcq()).getStatusCode());
        verify(dao, never()).save(any());
    }

    @Test
    void updateKeepsThePathId() {
        when(dao.existsById(5)).thenReturn(true);
        when(dao.save(any())).thenAnswer(inv -> inv.getArgument(0));

        Question saved = (Question) service.updateQuestion(5, mcq()).getBody();
        assertEquals(5, saved.getId());
        assertEquals("a", saved.getAnswer());
    }

    @Test
    void difficultyAndColumnLimitsAreChecked() {
        Question noDifficulty = mcq();
        noDifficulty.setDifficulty(null);
        assertThrows(IllegalArgumentException.class, () -> QuestionService.prepareForSave(noDifficulty));

        Question longCategory = mcq();
        longCategory.setCategory("x".repeat(46));
        assertThrows(IllegalArgumentException.class, () -> QuestionService.prepareForSave(longCategory));
    }

    @Test
    void longMsqAnswerTextIsShortened() {
        Question q = mcq();
        q.setType(QuestionType.MSQ);
        q.setOption1("a".repeat(200));
        q.setOption2("b".repeat(200));
        q.setAnswerOptions("1,2");
        QuestionService.prepareForSave(q);
        assertTrue(q.getAnswer().length() <= 255);
    }
}
