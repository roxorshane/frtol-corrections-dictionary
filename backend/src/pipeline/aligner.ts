import { AlignmentPair, AlignmentResult } from '../types';

/**
 * Levenshtein edit distance between two token sequences.
 */
export function levenshteinDistance(a: string[], b: string[]): number {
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

/**
 * Sequence alignment — stage 4 of the correction pipeline.
 *
 * Uses Levenshtein DP to globally align the expected and actual token
 * sequences.  Returns each aligned pair and the total edit distance.
 *
 * Pair types:
 *   matched=true              — exact token match
 *   matched=false, both set   — substitution
 *   matched=false, actual=null — expected token absent in actual (deletion)
 *   matched=false, expected=null — extra actual token not in expected (insertion)
 */
export function align(expected: string[], actual: string[]): AlignmentResult {
  const m = expected.length;
  const n = actual.length;

  const dp: number[][] = Array.from({ length: m + 1 }, (_, i) =>
    Array.from({ length: n + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)),
  );

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      dp[i][j] =
        expected[i - 1] === actual[j - 1]
          ? dp[i - 1][j - 1]
          : 1 + Math.min(dp[i - 1][j - 1], dp[i - 1][j], dp[i][j - 1]);
    }
  }

  // Backtrack to reconstruct the alignment
  const pairs: AlignmentPair[] = [];
  let i = m;
  let j = n;

  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && expected[i - 1] === actual[j - 1]) {
      // Exact match
      pairs.unshift({ expected: expected[i - 1], actual: actual[j - 1], matched: true });
      i--;
      j--;
    } else if (i > 0 && j > 0 && dp[i][j] === dp[i - 1][j - 1] + 1) {
      // Substitution
      pairs.unshift({ expected: expected[i - 1], actual: actual[j - 1], matched: false });
      i--;
      j--;
    } else if (i > 0 && dp[i][j] === dp[i - 1][j] + 1) {
      // Expected token missing from actual (deletion)
      pairs.unshift({ expected: expected[i - 1], actual: null, matched: false });
      i--;
    } else {
      // Extra actual token not in expected (insertion)
      pairs.unshift({ expected: null, actual: actual[j - 1], matched: false });
      j--;
    }
  }

  return { pairs, distance: dp[m][n] };
}
