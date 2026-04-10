import { AlignmentResult, ScoreResult } from '../types';

/**
 * Scoring model — stage 5 of the correction pipeline.
 *
 * phraseScore  — raw ICAO accuracy (actual vs expected, no normalization).
 * meaningScore — semantic accuracy (normalized+corrected actual vs expected).
 */
export function score(
  expectedTokens: string[],
  rawAlignment: AlignmentResult,
  correctedAlignment: AlignmentResult,
): ScoreResult {
  const total = expectedTokens.length;
  if (total === 0) {
    return { phraseScore: 0, meaningScore: 0, exactPhraseMatches: 0, matchedMeaningTokens: 0, totalExpectedTokens: 0 };
  }

  const exactPhraseMatches = rawAlignment.pairs.filter(
    (p) => p.matched && p.expected !== null,
  ).length;

  const matchedMeaningTokens = correctedAlignment.pairs.filter(
    (p) => p.matched && p.expected !== null,
  ).length;

  return {
    phraseScore: exactPhraseMatches / total,
    meaningScore: matchedMeaningTokens / total,
    exactPhraseMatches,
    matchedMeaningTokens,
    totalExpectedTokens: total,
  };
}
