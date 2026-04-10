import { processTransmission, fetchCorrections, PipelineResult } from './api.ts';
import { createSpeechRecognizer, isSpeechSupported } from './speech.ts';

// ── DOM refs ─────────────────────────────────────────────────────────────────

const expectedInput   = document.getElementById('expected-input')    as HTMLInputElement;
const transcriptInput = document.getElementById('transcript-input')  as HTMLInputElement;
const speakBtn        = document.getElementById('speak-btn')         as HTMLButtonElement;
const speechStatus    = document.getElementById('speech-status')     as HTMLSpanElement;
const analyzeBtn      = document.getElementById('analyze-btn')       as HTMLButtonElement;
const resultPanel     = document.getElementById('result-panel')      as HTMLElement;
const resultContent   = document.getElementById('result-content')    as HTMLElement;
const refreshBtn      = document.getElementById('refresh-btn')       as HTMLButtonElement;
const correctionsContent = document.getElementById('corrections-content') as HTMLElement;

// ── Speech recognition ───────────────────────────────────────────────────────

let stopRecognition: (() => void) | null = null;

if (!isSpeechSupported()) {
  speakBtn.title = 'Not supported in this browser';
  speakBtn.disabled = true;
  speechStatus.textContent = 'Speech not supported — type manually';
}

speakBtn.addEventListener('click', () => {
  if (stopRecognition) {
    stopRecognition();
    return;
  }

  stopRecognition = createSpeechRecognizer({
    onStart() {
      speakBtn.textContent = '⏹ Stop';
      speakBtn.classList.add('listening');
      speechStatus.textContent = 'Listening…';
      speechStatus.style.color = '';
      speechStatus.classList.add('active');
      transcriptInput.value = '';
    },
    onResult(transcript) {
      transcriptInput.value = transcript;
    },
    onError(message) {
      const isPermission = message.toLowerCase().includes('denied') || message.toLowerCase().includes('not-allowed');
      speechStatus.innerHTML = isPermission
        ? `${message} &mdash; click the <strong>lock icon</strong> in the address bar to allow microphone access, then refresh.`
        : message;
      speechStatus.classList.remove('active');
      speechStatus.style.color = 'var(--amber)';
      // Reset button state so the user can retry
      speakBtn.textContent = '🎤 Start Speaking';
      speakBtn.classList.remove('listening');
      stopRecognition = null;
    },
    onEnd() {
      speakBtn.textContent = '🎤 Start Speaking';
      speakBtn.classList.remove('listening');
      if (speechStatus.style.color !== 'var(--amber)') {
        speechStatus.textContent = 'Done';
      }
      speechStatus.classList.remove('active');
      stopRecognition = null;
    },
  });
});

// ── Analysis ─────────────────────────────────────────────────────────────────

analyzeBtn.addEventListener('click', async () => {
  const expected = expectedInput.value.trim();
  const actual   = transcriptInput.value.trim();

  if (!expected) { expectedInput.focus(); return; }
  if (!actual)   { transcriptInput.focus(); return; }

  analyzeBtn.disabled = true;
  analyzeBtn.textContent = 'Analyzing…';

  try {
    const result = await processTransmission(expected, actual);
    renderResult(result);
    resultPanel.hidden = false;
    resultPanel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  } catch (err) {
    resultContent.innerHTML = `<p style="color:var(--red)">Error: ${(err as Error).message}</p>`;
    resultPanel.hidden = false;
  } finally {
    analyzeBtn.disabled = false;
    analyzeBtn.textContent = 'Analyze';
  }
});

// ── Render result ─────────────────────────────────────────────────────────────

function pct(n: number): string {
  return `${Math.round(n * 100)}%`;
}

function scoreBarClass(n: number): string {
  if (n >= 0.8) return 'good';
  if (n >= 0.5) return 'warn';
  return 'bad';
}

function renderResult(r: PipelineResult): void {
  const isCorrect = r.feedback.meaningCorrect;

  let html = '';

  // Verdict banner
  html += `
    <div class="result-verdict ${isCorrect ? 'correct' : 'incorrect'}">
      ${r.feedback.message}
    </div>`;

  // Score grid
  html += `<div class="result-grid">`;
  for (const [label, val] of [
    ['Meaning score', r.scores.meaningScore],
    ['Phrase score',  r.scores.phraseScore],
  ] as [string, number][]) {
    const cls = scoreBarClass(val);
    html += `
      <div class="result-cell">
        <div class="result-cell-label">${label}</div>
        <div class="result-cell-value">${pct(val)}</div>
        <div class="score-bar-wrap">
          <div class="score-bar ${cls}" style="width:${pct(val)}"></div>
        </div>
      </div>`;
  }
  html += `</div>`;

  // Expected phrase
  html += `
    <div class="result-row">
      <div class="result-label">Expected</div>
      <div class="phrase-display">${r.expectedTokens.join(' ')}</div>
    </div>`;

  // Heard (raw tokens)
  html += `
    <div class="result-row">
      <div class="result-label">Heard</div>
      <div class="phrase-display">${r.rawActualTokens.join(' ')}</div>
    </div>`;

  // Recommended phrase (if needed)
  if (r.feedback.recommendedPhrase && !r.feedback.phraseCorrect) {
    html += `
      <div class="result-row">
        <div class="result-label">Recommended ICAO phrase</div>
        <div class="phrase-display" style="color:var(--green)">${r.feedback.recommendedPhrase}</div>
      </div>`;
  }

  // Incorrect tokens
  if (!r.feedback.meaningCorrect && r.feedback.incorrectTokens && r.feedback.incorrectTokens.length > 0) {
    const highlighted = r.expectedTokens.map((t) =>
      (r.feedback.incorrectTokens ?? []).includes(t)
        ? `<span class="token wrong">${t}</span>`
        : `<span class="token ok">${t}</span>`,
    ).join('');
    html += `
      <div class="result-row">
        <div class="result-label">Incorrect tokens highlighted</div>
        <div class="phrase-display">${highlighted}</div>
      </div>`;
  }

  // Ambiguous token warning
  if (r.hasAmbiguous) {
    html += `
      <div class="result-row">
        <div class="result-label" style="color:var(--amber)">Ambiguous tokens (not normalized)</div>
        <div class="phrase-display" style="color:var(--amber)">${r.ambiguousTokens.join(', ')}</div>
      </div>`;
  }

  // Normalization changes
  if (r.normalizationChanges.length > 0) {
    html += `<div class="result-label" style="margin-top:0.75rem">Normalizations applied</div>`;
    html += `<ul class="normalization-list">`;
    for (const c of r.normalizationChanges) {
      html += `
        <li>
          <span class="norm-original">${c.original}</span>
          <span class="norm-arrow">→</span>
          <span class="norm-normalized">${c.normalized}</span>
          <span class="norm-type">${c.type}</span>
        </li>`;
    }
    html += `</ul>`;
  }

  // Timing
  html += `<div style="margin-top:1rem;font-size:0.68rem;color:var(--text-dim)">
    Processed in ${r.processingTimeMs} ms &nbsp;·&nbsp;
    Alignment distance: ${r.correctedAlignment.distance}
  </div>`;

  resultContent.innerHTML = html;
}

// ── Corrections panel ─────────────────────────────────────────────────────────

async function loadCorrections(): Promise<void> {
  try {
    const stats = await fetchCorrections();
    if (stats.corrections.length === 0) {
      correctionsContent.innerHTML = `<p class="dim">No corrections learned yet. Corrections appear after 5+ consistent mismatches with &ge;90% confidence.</p>`;
      return;
    }
    let html = `<table>
      <thead><tr>
        <th>Actual (heard)</th>
        <th>Corrected to</th>
        <th>Confidence</th>
        <th>Occurrences</th>
      </tr></thead><tbody>`;
    for (const c of stats.corrections) {
      html += `<tr>
        <td>${c.actual_token}</td>
        <td style="color:var(--green)">${c.corrected_token}</td>
        <td>${Math.round(c.confidence * 100)}%</td>
        <td>${c.occurrences}</td>
      </tr>`;
    }
    html += `</tbody></table>`;
    correctionsContent.innerHTML = html;
  } catch {
    correctionsContent.innerHTML = `<p style="color:var(--red)">Could not load corrections. Is the backend running?</p>`;
  }
}

refreshBtn.addEventListener('click', loadCorrections);
loadCorrections();
