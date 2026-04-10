/** Shared shape between frontend and backend (mirrors backend/src/types.ts). */

export interface NormalizationChange {
  original: string;
  normalized: string;
  type: 'phonetic' | 'digit-variant' | 'number-expansion' | 'leading-zero';
  position: number;
}

export interface AlignmentPair {
  expected: string | null;
  actual: string | null;
  matched: boolean;
}

export interface AlignmentResult {
  pairs: AlignmentPair[];
  distance: number;
}

export interface ScoreResult {
  phraseScore: number;
  meaningScore: number;
  exactPhraseMatches: number;
  matchedMeaningTokens: number;
  totalExpectedTokens: number;
}

export interface FeedbackResult {
  meaningCorrect: boolean;
  phraseCorrect: boolean;
  message: string;
  recommendedPhrase?: string;
  incorrectTokens?: string[];
}

export interface PipelineResult {
  expectedTokens: string[];
  rawActualTokens: string[];
  normalizedActualTokens: string[];
  correctedActualTokens: string[];
  rawAlignment: AlignmentResult;
  correctedAlignment: AlignmentResult;
  scores: ScoreResult;
  feedback: FeedbackResult;
  processingTimeMs: number;
  normalizationChanges: NormalizationChange[];
  hasAmbiguous: boolean;
  ambiguousTokens: string[];
}

export interface CorrectionsStats {
  phrases: unknown[];
  mismatches: unknown[];
  corrections: Array<{
    actual_token: string;
    corrected_token: string;
    confidence: number;
    occurrences: number;
  }>;
}

const BASE = '/api';

export async function processTransmission(
  expected: string,
  actual: string,
): Promise<PipelineResult> {
  const res = await fetch(`${BASE}/process`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ expected, actual }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error((err as { error: string }).error ?? 'Request failed');
  }
  return res.json() as Promise<PipelineResult>;
}

export async function fetchCorrections(): Promise<CorrectionsStats> {
  const res = await fetch(`${BASE}/corrections`);
  if (!res.ok) throw new Error('Failed to fetch corrections');
  return res.json() as Promise<CorrectionsStats>;
}
