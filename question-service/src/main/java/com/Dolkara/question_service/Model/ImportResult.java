package com.Dolkara.question_service.Model;

import java.util.List;

/**
 * POST /question/import. Import is all-or-nothing: with any error nothing is saved
 * (created = 0). A dry run validates only. message is a one-line summary.
 */
public record ImportResult(boolean dryRun, int total, int valid, int created,
                           List<ImportError> errors, String message) {

    /** index counts from 0 in the posted array. */
    public record ImportError(int index, String message) {
    }
}
