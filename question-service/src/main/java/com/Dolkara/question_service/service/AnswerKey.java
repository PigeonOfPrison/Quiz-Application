package com.Dolkara.question_service.service;

import com.Dolkara.question_service.Model.Question;
import com.Dolkara.question_service.Model.enums.QuestionType;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.TreeSet;
import java.util.stream.Collectors;

/**
 * Answer checking by option number (MCQ, MSQ) or range (NAT), and the
 * normalisation every question goes through before it is saved.
 *
 * <p>A response is a string: option numbers 1-4, comma separated ("2", "1,3"),
 * or for NAT the number typed. Option text is never compared.
 */
public final class AnswerKey {

    private AnswerKey() {
    }

    /** True when the response is exactly right. MSQ is all-or-nothing; a blank response is never right. */
    public static boolean isCorrect(Question q, String response) {
        if (response == null || response.isBlank()) return false;
        if (typeOf(q) == QuestionType.NAT) {
            BigDecimal value = parseNumber(response);
            return value != null && q.getAnswerMin() != null
                    && value.compareTo(q.getAnswerMin()) >= 0
                    && value.compareTo(max(q)) <= 0;
        }
        TreeSet<Integer> chosen = parseOptions(response);
        return chosen != null && !chosen.isEmpty() && chosen.equals(new TreeSet<>(correctOptions(q)));
    }

    /** Right option numbers (1-4) for MCQ/MSQ, empty for NAT. */
    public static List<Integer> correctOptions(Question q) {
        if (typeOf(q) == QuestionType.NAT) return List.of();
        TreeSet<Integer> set = parseOptions(q.getAnswerOptions());
        return set == null ? List.of() : List.copyOf(set);
    }

    public static QuestionType typeOf(Question q) {
        return q.getType() == null ? QuestionType.MCQ : q.getType();
    }

    /**
     * Fills in and checks the answer key before a save: defaults the type to MCQ,
     * derives an MCQ's answerOptions from its answer text when missing (the trivia
     * feed and older imports send text), rebuilds the display answer, and for NAT
     * clears the options and defaults answerMax to answerMin.
     *
     * @throws IllegalArgumentException when the question can't be answered as given
     */
    public static void normalise(Question q) {
        QuestionType type = typeOf(q);
        q.setType(type);
        if (q.getQuestionTitle() == null || q.getQuestionTitle().isBlank())
            throw new IllegalArgumentException("questionTitle is required");

        if (type == QuestionType.NAT) {
            if (q.getAnswerMin() == null) throw new IllegalArgumentException("NAT needs answerMin");
            if (q.getAnswerMax() == null) q.setAnswerMax(q.getAnswerMin());
            if (q.getAnswerMin().compareTo(q.getAnswerMax()) > 0)
                throw new IllegalArgumentException("answerMin is above answerMax");
            q.setOption1(null);
            q.setOption2(null);
            q.setOption3(null);
            q.setOption4(null);
            q.setAnswerOptions(null);
            q.setAnswer(q.getAnswerMin().compareTo(q.getAnswerMax()) == 0
                    ? plain(q.getAnswerMin())
                    : plain(q.getAnswerMin()) + " to " + plain(q.getAnswerMax()));
            return;
        }

        List<String> options = options(q);
        if (options.stream().anyMatch(o -> o == null || o.isBlank()))
            throw new IllegalArgumentException(type + " needs four non-empty options");
        q.setAnswerMin(null);
        q.setAnswerMax(null);

        TreeSet<Integer> right = parseOptions(q.getAnswerOptions());
        if ((right == null || right.isEmpty()) && type == QuestionType.MCQ && q.getAnswer() != null) {
            int i = options.stream().map(String::trim).toList().indexOf(q.getAnswer().trim());
            if (i >= 0) right = new TreeSet<>(List.of(i + 1));
        }
        if (right == null || right.isEmpty())
            throw new IllegalArgumentException(type + " needs answerOptions (option numbers 1-4)");
        if (type == QuestionType.MCQ && right.size() != 1)
            throw new IllegalArgumentException("MCQ has exactly one right option");

        q.setAnswerOptions(right.stream().map(String::valueOf).collect(Collectors.joining(",")));
        q.setAnswer(right.stream().map(i -> options.get(i - 1)).collect(Collectors.joining("; ")));
    }

    private static List<String> options(Question q) {
        List<String> list = new ArrayList<>(4);
        list.add(q.getOption1());
        list.add(q.getOption2());
        list.add(q.getOption3());
        list.add(q.getOption4());
        return list;
    }

    /** "1,3" -> {1, 3}; null when anything isn't an option number 1-4. */
    static TreeSet<Integer> parseOptions(String s) {
        if (s == null || s.isBlank()) return null;
        TreeSet<Integer> set = new TreeSet<>();
        for (String part : s.split(",")) {
            try {
                int n = Integer.parseInt(part.trim());
                if (n < 1 || n > 4) return null;
                set.add(n);
            } catch (NumberFormatException e) {
                return null;
            }
        }
        return set;
    }

    static BigDecimal parseNumber(String s) {
        try {
            return new BigDecimal(s.trim());
        } catch (NumberFormatException e) {
            return null;
        }
    }

    private static BigDecimal max(Question q) {
        return Objects.requireNonNullElse(q.getAnswerMax(), q.getAnswerMin());
    }

    private static String plain(BigDecimal d) {
        return d.stripTrailingZeros().toPlainString();
    }
}
