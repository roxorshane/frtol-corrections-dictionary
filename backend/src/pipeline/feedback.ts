import { AlignmentResult, FeedbackResult, ScoreResult } from '../types';

/** Minimum meaning score to consider the transmission semantically correct. */
const MEANING_THRESHOLD = 0.7;

/**
 * Feedback generator — stage 6 of the correction pipeline.
 *
 * Case 1 — meaning correct, phrase incorrect:
 *   Confirm understanding, recommend ICAO phrase.
 *
 * Case 2 — meaning correct, phrase correct:
 *   Confirm correct transmission.
 *
 * Case 3 — meaning incorrect:
 *   Flag incorrect transmission, highlight missing/wrong tokens.
 */
export function generateFeedback(
  scores: ScoreResult,
  expectedTokens: string[],
  correctedAlignment: AlignmentResult,
): FeedbackResult {
  const meaningCorrect = scores.meaningScore >= MEANING_THRESHOLD;
  const phraseCorrect = scores.phraseScore >= 1.0;

  if (meaningCorrect && phraseCorrect) {
    return {
      meaningCorrect: true,
      phraseCorrect: true,
      message: '✔ Correct transmission',
    };
  }

  if (meaningCorrect && !phraseCorrect) {
    return {
      meaningCorrect: true,
      phraseCorrect: false,
      message: '✔ Meaning correct',
      recommendedPhrase: expectedTokens.join(' '),
    };
  }

  // Meaning incorrect — identify which expected tokens were not found
  const incorrectTokens = correctedAlignment.pairs
    .filter((p) => !p.matched && p.expected !== null)
    .map((p) => p.expected as string);

  return {
    meaningCorrect: false,
    phraseCorrect: false,
    message: '✘ Incorrect transmission',
    incorrectTokens,
  };
}
