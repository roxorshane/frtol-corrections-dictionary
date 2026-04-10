import Database from 'better-sqlite3';
import { AlignmentResult } from '../types';

/** Minimum times a mismatch must occur before a correction can be learned. */
const MIN_OCCURRENCES = 5;

/** Minimum confidence (occurrences / exposures) to promote a correction. */
const MIN_CONFIDENCE = 0.9;

/**
 * Tokens shorter than or equal to this length are never candidates for
 * learning — prevents partial-word corrections.
 */
const MIN_TOKEN_LENGTH = 4;

/**
 * Maximum Levenshtein distance between actual and expected tokens.
 * Pairs too far apart are not recorded — prevents unsafe corrections from
 * severe misrecognitions (e.g. "wreck" → "request", distance = 6).
 */
const MAX_CORRECTION_DISTANCE = 3;

// ── Internal helpers ────────────────────────────────────────────────────────

function tokenLevenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, (_, i) =>
    Array.from({ length: n + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)),
  );
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      dp[i][j] =
        a[i - 1] === b[j - 1]
          ? dp[i - 1][j - 1]
          : 1 + Math.min(dp[i - 1][j - 1], dp[i - 1][j], dp[i][j - 1]);
    }
  }
  return dp[m][n];
}

function shouldRecordMismatch(actualToken: string, expectedToken: string): boolean {
  if (actualToken.length <= MIN_TOKEN_LENGTH) return false;
  if (expectedToken.length <= MIN_TOKEN_LENGTH) return false;
  return tokenLevenshtein(actualToken, expectedToken) <= MAX_CORRECTION_DISTANCE;
}

// ── Exported operations ─────────────────────────────────────────────────────

/**
 * Increment the exposure counter for an expected phrase.
 * Creates the row on first encounter.
 */
export function incrementExposure(db: Database.Database, phrase: string): void {
  db.prepare(`
    INSERT INTO phrase_exposure (expected_phrase, exposures)
    VALUES (?, 1)
    ON CONFLICT(expected_phrase) DO UPDATE SET
      exposures = exposures + 1,
      last_seen = CURRENT_TIMESTAMP
  `).run(phrase);
}

/**
 * Record a token-level mismatch between what was expected and what was heard,
 * provided the pair passes the distance and length safety checks.
 */
export function recordMismatch(
  db: Database.Database,
  phrase: string,
  expectedToken: string,
  actualToken: string,
): void {
  if (!shouldRecordMismatch(actualToken, expectedToken)) return;

  db.prepare(`
    INSERT INTO token_mismatch (expected_phrase, expected_token, actual_token, occurrences)
    VALUES (?, ?, ?, 1)
    ON CONFLICT(expected_phrase, expected_token, actual_token) DO UPDATE SET
      occurrences = occurrences + 1
  `).run(phrase, expectedToken, actualToken);
}

/**
 * Walk all substitution pairs in an alignment and record individual mismatches.
 */
export function recordAlignmentMismatches(
  db: Database.Database,
  phrase: string,
  alignment: AlignmentResult,
): void {
  for (const pair of alignment.pairs) {
    if (!pair.matched && pair.expected !== null && pair.actual !== null) {
      recordMismatch(db, phrase, pair.expected, pair.actual);
    }
  }
}

/**
 * Recompute learned corrections from current mismatch data.
 * A correction is promoted when:
 *   occurrences >= MIN_OCCURRENCES  AND
 *   confidence  >= MIN_CONFIDENCE   (confidence = occurrences / exposures)
 */
export function updateLearnedCorrections(db: Database.Database): void {
  type MismatchRow = {
    expected_phrase: string;
    expected_token: string;
    actual_token: string;
    occurrences: number;
    exposures: number;
  };

  const mismatches = db.prepare(`
    SELECT tm.expected_phrase, tm.expected_token, tm.actual_token,
           tm.occurrences, pe.exposures
    FROM token_mismatch tm
    JOIN phrase_exposure pe ON pe.expected_phrase = tm.expected_phrase
    WHERE tm.occurrences >= ?
  `).all(MIN_OCCURRENCES) as MismatchRow[];

  for (const m of mismatches) {
    if (m.exposures === 0) continue;
    const confidence = m.occurrences / m.exposures;
    if (confidence < MIN_CONFIDENCE) continue;

    db.prepare(`
      INSERT INTO learned_correction (actual_token, corrected_token, confidence, occurrences)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(actual_token) DO UPDATE SET
        corrected_token = excluded.corrected_token,
        confidence      = excluded.confidence,
        occurrences     = excluded.occurrences,
        last_updated    = CURRENT_TIMESTAMP
    `).run(m.actual_token, m.expected_token, confidence, m.occurrences);
  }
}

/**
 * Fetch all learned corrections whose confidence meets the threshold.
 */
export function getLearnedCorrections(db: Database.Database): Array<{
  actual_token: string;
  corrected_token: string;
  confidence: number;
}> {
  return db.prepare(`
    SELECT actual_token, corrected_token, confidence
    FROM learned_correction
    WHERE confidence >= ?
    ORDER BY confidence DESC
  `).all(MIN_CONFIDENCE) as Array<{
    actual_token: string;
    corrected_token: string;
    confidence: number;
  }>;
}

/**
 * Return full stats for the /api/corrections endpoint.
 */
export function getExposureStats(db: Database.Database) {
  return {
    phrases: db.prepare('SELECT * FROM phrase_exposure ORDER BY exposures DESC').all(),
    mismatches: db.prepare('SELECT * FROM token_mismatch ORDER BY occurrences DESC').all(),
    corrections: db.prepare('SELECT * FROM learned_correction ORDER BY confidence DESC').all(),
  };
}
