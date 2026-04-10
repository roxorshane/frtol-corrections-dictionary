import Database from 'better-sqlite3';
import { getLearnedCorrections } from '../database/operations';

/**
 * Tokens shorter than or equal to this length are never corrected.
 * Prevents partial-word and abbreviation auto-corrections.
 * Example: "req" (3 chars) must NOT autocorrect to "request".
 */
const MIN_TOKEN_LENGTH = 4;

/**
 * Apply learned corrections — stage 3 of the correction pipeline.
 *
 * Only tokens that:
 *   - exceed MIN_TOKEN_LENGTH
 *   - have an entry in the learned_correction table with confidence >= threshold
 * are corrected.  All other tokens pass through unchanged.
 */
export function applyLearnedCorrections(tokens: string[], db: Database.Database): string[] {
  const corrections = getLearnedCorrections(db);
  if (corrections.length === 0) return tokens;

  return tokens.map((token) => {
    if (token.length <= MIN_TOKEN_LENGTH) return token;
    const entry = corrections.find((c) => c.actual_token === token);
    return entry ? entry.corrected_token : token;
  });
}
