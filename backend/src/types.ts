export interface NormalizationChange {
  original: string;
  normalized: string;
  type: 'phonetic' | 'digit-variant' | 'number-expansion' | 'leading-zero';
  /** Position in the output token array where the change lands. */
  position: number;
}

export interface NormalizationResult {
  tokens: string[];
  changes: NormalizationChange[];
  hasAmbiguous: boolean;
  ambiguousTokens: string[];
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

export interface ProcessRequest {
  expected: string;
  actual: string;
}
