import { tokenize } from '../pipeline/tokenizer';
import { normalize } from '../pipeline/normalizer';
import { align } from '../pipeline/aligner';
import { score } from '../pipeline/scorer';
import { generateFeedback } from '../pipeline/feedback';

/** Run the pure (no-DB) pipeline stages and return all intermediate results. */
function runPipeline(expected: string, actual: string) {
  const expectedTokens = tokenize(expected);
  const rawActualTokens = tokenize(actual);
  const normResult = normalize(rawActualTokens);
  // No learned corrections in unit tests (no DB)
  const correctedTokens = normResult.tokens;
  const rawAlignment = align(expectedTokens, rawActualTokens);
  const correctedAlignment = align(expectedTokens, correctedTokens);
  const scores = score(expectedTokens, rawAlignment, correctedAlignment);
  const feedback = generateFeedback(scores, expectedTokens, correctedAlignment);
  return { expectedTokens, rawActualTokens, normResult, rawAlignment, correctedAlignment, scores, feedback };
}

// ── Tokenizer ────────────────────────────────────────────────────────────────

describe('tokenizer', () => {
  test('lowercases and strips punctuation', () => {
    expect(tokenize('Runway Twenty-Three!')).toEqual(['runway', 'twentythree']);
  });

  test('splits on whitespace and drops empty tokens', () => {
    expect(tokenize('  alpha   bravo  ')).toEqual(['alpha', 'bravo']);
  });
});

// ── Normalizer ───────────────────────────────────────────────────────────────

describe('normalizer — phonetic simplification', () => {
  test('ay → alpha, bee → bravo', () => {
    const { tokens } = normalize(['ay', 'bee']);
    expect(tokens).toEqual(['alpha', 'bravo']);
  });

  test('see → charlie, dee → delta', () => {
    const { tokens } = normalize(['see', 'dee']);
    expect(tokens).toEqual(['charlie', 'delta']);
  });
});

describe('normalizer — spoken digit variants', () => {
  test('tree → three, fife → five, niner → nine', () => {
    const { tokens } = normalize(['tree', 'fife', 'niner']);
    expect(tokens).toEqual(['three', 'five', 'nine']);
  });
});

describe('normalizer — number expansion', () => {
  test('twenty three → two three', () => {
    const { tokens } = normalize(['runway', 'twenty', 'three']);
    expect(tokens).toEqual(['runway', 'two', 'three']);
  });

  test('forty five → four five', () => {
    const { tokens } = normalize(['forty', 'five']);
    expect(tokens).toEqual(['four', 'five']);
  });

  test('twenty alone → two zero', () => {
    const { tokens } = normalize(['twenty']);
    expect(tokens).toEqual(['two', 'zero']);
  });
});

describe('normalizer — leading zero recovery', () => {
  test('academy one → academy zero one', () => {
    const { tokens } = normalize(['academy', 'one']);
    expect(tokens).toEqual(['academy', 'zero', 'one']);
  });

  test('flight nine → flight zero nine', () => {
    const { tokens } = normalize(['flight', 'nine']);
    expect(tokens).toEqual(['flight', 'zero', 'nine']);
  });

  test('runway two three — no zero inserted (two adjacent digits)', () => {
    const { tokens } = normalize(['runway', 'two', 'three']);
    expect(tokens).toEqual(['runway', 'two', 'three']);
  });
});

describe('normalizer — ambiguous token safety', () => {
  test('"to" is flagged as ambiguous and left unchanged', () => {
    const result = normalize(['to']);
    expect(result.hasAmbiguous).toBe(true);
    expect(result.ambiguousTokens).toContain('to');
    expect(result.tokens).toEqual(['to']);
  });

  test('"too" is flagged as ambiguous and left unchanged', () => {
    const result = normalize(['too']);
    expect(result.hasAmbiguous).toBe(true);
    expect(result.ambiguousTokens).toContain('too');
    expect(result.tokens).toEqual(['too']);
  });
});

// ── Full pipeline test cases from spec ───────────────────────────────────────

describe('Spec Test 1 — Beginner Phrase (leading zero recovery)', () => {
  test('academy one: meaning correct, phrase suggestion provided', () => {
    const r = runPipeline('academy zero one', 'academy one');

    expect(r.normResult.tokens).toEqual(['academy', 'zero', 'one']);
    expect(r.feedback.meaningCorrect).toBe(true);
    expect(r.feedback.phraseCorrect).toBe(false);
    expect(r.feedback.recommendedPhrase).toBe('academy zero one');
    expect(r.scores.meaningScore).toBe(1.0);
  });
});

describe('Spec Test 2 — Phonetic Letters', () => {
  test('ay bee: accepted and normalized to alpha bravo', () => {
    const r = runPipeline('alpha bravo', 'ay bee');

    expect(r.normResult.tokens).toEqual(['alpha', 'bravo']);
    expect(r.feedback.meaningCorrect).toBe(true);
    expect(r.scores.meaningScore).toBe(1.0);
  });
});

describe('Spec Test 3 — Number Phrase', () => {
  test('runway twenty three: accepted (normalized to runway two three)', () => {
    const r = runPipeline('runway two three', 'runway twenty three');

    expect(r.normResult.tokens).toEqual(['runway', 'two', 'three']);
    expect(r.feedback.meaningCorrect).toBe(true);
    expect(r.scores.meaningScore).toBe(1.0);
  });
});

describe('Spec Test 4 — Ambiguous Word', () => {
  test('"to" vs expected "two": rejected (ambiguous, meaning incorrect)', () => {
    const r = runPipeline('two', 'to');

    expect(r.normResult.hasAmbiguous).toBe(true);
    expect(r.normResult.ambiguousTokens).toContain('to');
    expect(r.feedback.meaningCorrect).toBe(false);
    expect(r.scores.meaningScore).toBe(0);
  });
});

describe('Spec Test 5 — Severe Misrecognition', () => {
  test('wreck best bay sick sir fist: low meaning score, meaning incorrect', () => {
    const r = runPipeline('request basic service', 'wreck best bay sick sir fist');

    expect(r.feedback.meaningCorrect).toBe(false);
    expect(r.scores.meaningScore).toBeLessThan(0.5);
  });

  test('severe misrecognition produces non-empty incorrectTokens list', () => {
    const r = runPipeline('request basic service', 'wreck best bay sick sir fist');
    expect(r.feedback.incorrectTokens).toBeDefined();
    expect((r.feedback.incorrectTokens ?? []).length).toBeGreaterThan(0);
  });
});

// ── Alignment ────────────────────────────────────────────────────────────────

describe('aligner', () => {
  test('identical sequences have distance 0 and all pairs matched', () => {
    const result = align(['alpha', 'bravo'], ['alpha', 'bravo']);
    expect(result.distance).toBe(0);
    expect(result.pairs.every((p) => p.matched)).toBe(true);
  });

  test('single substitution → distance 1', () => {
    const result = align(['two'], ['to']);
    expect(result.distance).toBe(1);
    expect(result.pairs[0].matched).toBe(false);
  });

  test('deletion of expected token reflected in pairs', () => {
    const result = align(['academy', 'zero', 'one'], ['academy', 'one']);
    expect(result.distance).toBe(1);
    const deleted = result.pairs.find((p) => p.expected === 'zero' && p.actual === null);
    expect(deleted).toBeDefined();
  });
});

// ── Scorer ───────────────────────────────────────────────────────────────────

describe('scorer', () => {
  test('perfect corrected alignment → meaningScore 1.0', () => {
    const expectedTokens = ['alpha', 'bravo'];
    const perfect = align(expectedTokens, expectedTokens);
    const raw = align(expectedTokens, ['ay', 'bee']);
    const scores = score(expectedTokens, raw, perfect);
    expect(scores.meaningScore).toBe(1.0);
    expect(scores.phraseScore).toBeLessThan(1.0);
  });
});
