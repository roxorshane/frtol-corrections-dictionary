import express, { Request, Response } from 'express';
import cors from 'cors';
import { createDatabase } from './database/db';
import {
  incrementExposure,
  recordAlignmentMismatches,
  updateLearnedCorrections,
  getExposureStats,
} from './database/operations';
import { tokenize } from './pipeline/tokenizer';
import { normalize } from './pipeline/normalizer';
import { align } from './pipeline/aligner';
import { score } from './pipeline/scorer';
import { generateFeedback } from './pipeline/feedback';
import { applyLearnedCorrections } from './pipeline/corrections';
import { PipelineResult, ProcessRequest } from './types';

const app = express();
const db = createDatabase();

app.use(cors());
app.use(express.json());

/**
 * POST /api/process
 *
 * Run the full correction pipeline for one transmission attempt.
 * Body: { expected: string, actual: string }
 */
app.post('/api/process', (req: Request, res: Response) => {
  const start = Date.now();
  const { expected, actual } = req.body as ProcessRequest;

  if (!expected || typeof expected !== 'string') {
    res.status(400).json({ error: '"expected" is required and must be a string' });
    return;
  }
  if (!actual || typeof actual !== 'string') {
    res.status(400).json({ error: '"actual" is required and must be a string' });
    return;
  }

  try {
    // 1. Tokenize
    const expectedTokens = tokenize(expected);
    const rawActualTokens = tokenize(actual);

    // 2. Semantic normalization
    const normResult = normalize(rawActualTokens);

    // 3. Apply learned corrections on top of normalization
    const correctedTokens = applyLearnedCorrections(normResult.tokens, db);

    // 4. Sequence alignment — raw and corrected
    const rawAlignment = align(expectedTokens, rawActualTokens);
    const correctedAlignment = align(expectedTokens, correctedTokens);

    // 5. Score
    const scores = score(expectedTokens, rawAlignment, correctedAlignment);

    // 6. Feedback
    const feedback = generateFeedback(scores, expectedTokens, correctedAlignment);

    // 7. Persist exposure and mismatch data, then refresh corrections
    incrementExposure(db, expected);
    recordAlignmentMismatches(db, expected, correctedAlignment);
    updateLearnedCorrections(db);

    const result: PipelineResult = {
      expectedTokens,
      rawActualTokens,
      normalizedActualTokens: normResult.tokens,
      correctedActualTokens: correctedTokens,
      rawAlignment,
      correctedAlignment,
      scores,
      feedback,
      processingTimeMs: Date.now() - start,
      normalizationChanges: normResult.changes,
      hasAmbiguous: normResult.hasAmbiguous,
      ambiguousTokens: normResult.ambiguousTokens,
    };

    res.json(result);
  } catch (err) {
    console.error('[pipeline error]', err);
    res.status(500).json({ error: 'Processing failed' });
  }
});

/**
 * GET /api/corrections
 *
 * Return phrase exposures, token mismatches, and learned corrections.
 */
app.get('/api/corrections', (_req: Request, res: Response) => {
  try {
    res.json(getExposureStats(db));
  } catch (err) {
    console.error('[db error]', err);
    res.status(500).json({ error: 'Database read failed' });
  }
});

/**
 * GET /api/health
 */
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

const PORT = process.env.PORT ?? 3001;
app.listen(PORT, () => {
  console.log(`Aviation STT backend listening on http://localhost:${PORT}`);
});

export default app;
