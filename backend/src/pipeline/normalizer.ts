import { NormalizationChange, NormalizationResult } from '../types';

/**
 * Tokens that are semantically ambiguous and must never be auto-corrected.
 * E.g. "to" could mean the preposition, the number "two", or "too".
 */
const AMBIGUOUS_TOKENS = new Set(['to', 'too']);

/**
 * Colloquial phonetic letter pronunciations → ICAO phonetic alphabet.
 */
const PHONETIC_MAP: Record<string, string> = {
  ay: 'alpha',
  bee: 'bravo',
  see: 'charlie',
  dee: 'delta',
};

/**
 * Non-standard spoken digit variants used in aviation radio.
 */
const DIGIT_VARIANT_MAP: Record<string, string> = {
  tree: 'three',
  fife: 'five',
  niner: 'nine',
};

/**
 * Tens words → their leading digit for compound-number expansion.
 * "twenty three" → "two three"   (runway 23)
 * "forty five"   → "four five"   (heading 045)
 */
const TENS_TO_DIGIT: Record<string, string> = {
  twenty: 'two',
  thirty: 'three',
  forty: 'four',
  fifty: 'five',
  sixty: 'six',
  seventy: 'seven',
  eighty: 'eight',
  ninety: 'nine',
};

/** All single-digit spoken words (zero through nine). */
const ALL_DIGIT_WORDS = new Set([
  'zero', 'one', 'two', 'three', 'four',
  'five', 'six', 'seven', 'eight', 'nine',
]);

/** Single non-zero digit words — candidates for leading-zero recovery. */
const SINGLE_NONZERO_DIGITS = new Set([
  'one', 'two', 'three', 'four', 'five',
  'six', 'seven', 'eight', 'nine',
]);

/**
 * Semantic Normalization Layer — stage 2 of the correction pipeline.
 *
 * Passes:
 *   1. Single-token substitutions (phonetic + digit variants).
 *      Ambiguous tokens are flagged and left unchanged.
 *   2. Multi-token number expansion (e.g. "twenty three" → "two three").
 *   3. Leading-zero recovery (e.g. "academy one" → "academy zero one").
 */
export function normalize(tokens: string[]): NormalizationResult {
  const changes: NormalizationChange[] = [];
  const ambiguousTokens: string[] = [];

  // ── Pass 1: single-token substitutions ──────────────────────────────────
  const pass1 = tokens.map((token) => {
    if (AMBIGUOUS_TOKENS.has(token)) {
      ambiguousTokens.push(token);
      return token; // leave unchanged — never normalize ambiguous words
    }
    if (PHONETIC_MAP[token]) {
      return PHONETIC_MAP[token];
    }
    if (DIGIT_VARIANT_MAP[token]) {
      return DIGIT_VARIANT_MAP[token];
    }
    return token;
  });

  // Record single-token changes (done after the map so positions are stable)
  tokens.forEach((original, idx) => {
    const normalized = pass1[idx];
    if (normalized !== original && !AMBIGUOUS_TOKENS.has(original)) {
      const type = PHONETIC_MAP[original] ? 'phonetic' : 'digit-variant';
      changes.push({ original, normalized, type, position: idx });
    }
  });

  // ── Pass 2: multi-token number expansion ────────────────────────────────
  const pass2: string[] = [];
  let i = 0;
  while (i < pass1.length) {
    const token = pass1[i];
    const digit = TENS_TO_DIGIT[token];

    if (digit) {
      const next = pass1[i + 1];
      if (next !== undefined && ALL_DIGIT_WORDS.has(next)) {
        // e.g. "twenty three" → "two" "three"
        changes.push({
          original: `${token} ${next}`,
          normalized: `${digit} ${next}`,
          type: 'number-expansion',
          position: pass2.length,
        });
        pass2.push(digit, next);
        i += 2;
      } else {
        // e.g. "twenty" (alone) → "two" "zero"
        changes.push({
          original: token,
          normalized: `${digit} zero`,
          type: 'number-expansion',
          position: pass2.length,
        });
        pass2.push(digit, 'zero');
        i++;
      }
    } else {
      pass2.push(token);
      i++;
    }
  }

  // ── Pass 3: leading-zero recovery ───────────────────────────────────────
  // A single non-zero digit preceded by a non-digit word AND not followed
  // by another digit word gets a "zero" prepended.
  //   "academy one"   → "academy zero one"
  //   "runway two three" → unchanged (next token is also a digit)
  const pass3: string[] = [];
  for (let j = 0; j < pass2.length; j++) {
    const token = pass2[j];
    const prev = pass3.length > 0 ? pass3[pass3.length - 1] : null;
    const next = pass2[j + 1];

    const isInsertionCandidate =
      SINGLE_NONZERO_DIGITS.has(token) &&
      prev !== null &&
      !ALL_DIGIT_WORDS.has(prev) &&
      (next === undefined || !ALL_DIGIT_WORDS.has(next));

    if (isInsertionCandidate) {
      changes.push({
        original: token,
        normalized: `zero ${token}`,
        type: 'leading-zero',
        position: pass3.length,
      });
      pass3.push('zero');
    }
    pass3.push(token);
  }

  return {
    tokens: pass3,
    changes,
    hasAmbiguous: ambiguousTokens.length > 0,
    ambiguousTokens,
  };
}
