import { useState, useRef, useEffect, useCallback } from 'react';
import type { Prompt } from '../types';
import { usePTT } from '../hooks/usePTT';
import { supabase } from '../lib/supabase';
import { applyCorrections, loadCorrections } from '../lib/corrections';
import PTTButton from './PTTButton';
import PromptDisplay from './PromptDisplay';

interface Props {
  category: string;
  prompts: Prompt[];
  onSampleSaved: () => void;
  onBack: () => void;
}

interface Stats {
  match: number;
  corrected: number;
  mismatch: number;
}

interface CaptureLogEntry {
  prompt: Prompt;
  heard: string;
  corrected: string;
  result: 'match' | 'corrected' | 'mismatch';
}

const normalise = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim();

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export default function CaptureSession({ category, prompts, onSampleSaved, onBack }: Props) {
  const [shuffledPrompts] = useState(() => shuffle(prompts));
  const [currentIndex, setCurrentIndex] = useState(0);
  const [flash, setFlash] = useState<'green' | 'blue' | 'amber' | null>(null);
  const [correctedTranscript, setCorrectedTranscript] = useState('');
  const [heardTranscript, setHeardTranscript] = useState('');
  const [done, setDone] = useState(false);
  const [stats, setStats] = useState<Stats>({ match: 0, corrected: 0, mismatch: 0 });
  const [autoAdvance, setAutoAdvance] = useState(true);
  const [captureLog, setCaptureLog] = useState<CaptureLogEntry[]>([]);
  const [waitingForManualAdvance, setWaitingForManualAdvance] = useState(false);
  const [overridePrompt, setOverridePrompt] = useState<Prompt | null>(null);
  const overridePromptRef = useRef<Prompt | null>(null);
  const advancingRef = useRef(false);
  const currentIndexRef = useRef(0);

  // Stable wrapper so usePTT is called before handleComplete is defined
  const completeRef = useRef<(transcript: string) => void>(() => {});

  const {
    pressing,
    processing,
    transcript,
    beginTransmission,
    endTransmission,
    abortTransmission,
    clearTranscript,
  } = usePTT((t) => completeRef.current(t));

  useEffect(() => { currentIndexRef.current = currentIndex; }, [currentIndex]);

  const doAdvance = useCallback(
    (fromIndex: number) => {
      advancingRef.current = false;
      clearTranscript();
      setCorrectedTranscript('');
      setHeardTranscript('');
      setFlash(null);
      setWaitingForManualAdvance(false);
      overridePromptRef.current = null;
      setOverridePrompt(null);
      const next = fromIndex + 1;
      if (next >= shuffledPrompts.length) {
        setDone(true);
      } else {
        setCurrentIndex(next);
      }
    },
    [shuffledPrompts.length, clearTranscript],
  );

  const handleComplete = useCallback(
    (heard: string) => {
      if (advancingRef.current) return;

      const idx = currentIndexRef.current;
      const activePrompt = overridePromptRef.current ?? shuffledPrompts[idx];
      const corrected = applyCorrections(heard);

      advancingRef.current = true;
      setCorrectedTranscript(corrected);
      setHeardTranscript(heard);

      if (normalise(heard) === normalise(activePrompt.expectedText)) {
        // Raw match — no DB write
        setFlash('green');
        setStats((prev) => ({ ...prev, match: prev.match + 1 }));
        onSampleSaved();
        setCaptureLog((prev) => [
          { prompt: activePrompt, heard, corrected, result: 'match' as const },
          ...prev,
        ].slice(0, 10));
        if (autoAdvance) {
          setTimeout(() => doAdvance(idx), 500);
        } else {
          advancingRef.current = false;
          setWaitingForManualAdvance(true);
        }
      } else {
        // Mismatch — save to DB via upsert (increments occurrences if duplicate)
        const correctedMatches = normalise(corrected) === normalise(activePrompt.expectedText);
        setFlash(correctedMatches ? 'blue' : 'amber');
        setStats((prev) => ({
          ...prev,
          corrected: prev.corrected + (correctedMatches ? 1 : 0),
          mismatch: prev.mismatch + (correctedMatches ? 0 : 1),
        }));
        setCaptureLog((prev) => [
          { prompt: activePrompt, heard, corrected, result: correctedMatches ? 'corrected' as const : 'mismatch' as const },
          ...prev,
        ].slice(0, 10));

        void supabase
          .rpc('upsert_samples', {
            arg_expected: activePrompt.expectedText,
            arg_heard: heard,
            arg_category: activePrompt.category,
          })
          .then(() => {
            onSampleSaved();
            void loadCorrections(); // Refresh dictionary after new data
          });

        if (autoAdvance) {
          setTimeout(() => doAdvance(idx), 500);
        } else {
          advancingRef.current = false;
          setWaitingForManualAdvance(true);
        }
      }
    },
    [shuffledPrompts, onSampleSaved, doAdvance, autoAdvance],
  );

  // Keep completeRef pointing at the latest handleComplete
  useEffect(() => { completeRef.current = handleComplete; }, [handleComplete]);

  const handleSkip = useCallback(() => {
    if (advancingRef.current && !waitingForManualAdvance) return;
    abortTransmission();
    clearTranscript();
    setCorrectedTranscript('');
    setHeardTranscript('');
    advancingRef.current = true;
    const idx = currentIndexRef.current;
    setTimeout(() => doAdvance(idx), 100);
  }, [abortTransmission, clearTranscript, doAdvance, waitingForManualAdvance]);

  if (done) {
    const total = stats.match + stats.corrected + stats.mismatch;
    return (
      <div
        className="min-h-screen text-white flex flex-col items-center justify-center p-6 text-center"
        style={{ backgroundColor: '#0a0f1a' }}
      >
        <div className="text-6xl mb-4" role="img" aria-label="complete">
          ✓
        </div>
        <h2 className="text-2xl font-bold mb-2">Category complete!</h2>
        <p className="text-sm mb-4" style={{ color: '#6b7280' }}>
          {total} prompt{total !== 1 ? 's' : ''} completed
        </p>
        <p className="text-sm tabular-nums mb-10" style={{ color: '#4b5563' }}>
          ✓ {stats.match}&nbsp;&nbsp;🔧 {stats.corrected}&nbsp;&nbsp;✗ {stats.mismatch}
        </p>
        <button
          onClick={onBack}
          className="px-6 py-3 rounded-xl font-medium text-white text-sm"
          style={{ backgroundColor: '#1d4ed8', border: 'none', cursor: 'pointer' }}
        >
          Choose another category
        </button>
      </div>
    );
  }

  const activePrompt = overridePrompt ?? shuffledPrompts[currentIndex];
  const totalAttempted = stats.match + stats.corrected + stats.mismatch;

  return (
    <div
      className="min-h-screen text-white flex flex-col"
      style={{ backgroundColor: '#0a0f1a' }}
    >
      {/* Header */}
      <div
        className="flex items-center px-4 py-3 flex-shrink-0"
        style={{ borderBottom: '1px solid #1a2236' }}
      >
        <button
          onClick={onBack}
          className="text-2xl mr-3 leading-none"
          style={{ color: '#6b7280', background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
          aria-label="Back to categories"
        >
          ←
        </button>
        <div className="flex-1 min-w-0">
          <span className="block text-sm truncate" style={{ color: '#9ca3af' }}>
            {category}
          </span>
          {totalAttempted > 0 && (
            <span className="block text-xs tabular-nums" style={{ color: '#4b5563' }}>
              ✓ {stats.match}&nbsp;&nbsp;🔧 {stats.corrected}&nbsp;&nbsp;✗ {stats.mismatch}
            </span>
          )}
        </div>
        <span className="text-sm tabular-nums flex-shrink-0 ml-3" style={{ color: '#4b5563' }}>
          {currentIndex + 1}&thinsp;/&thinsp;{shuffledPrompts.length}
        </span>
        <button
          onClick={() => setAutoAdvance((v) => !v)}
          className="ml-4 flex-shrink-0 text-xs px-2 py-1 rounded"
          style={{
            background: autoAdvance ? '#1d4ed8' : '#374151',
            color: autoAdvance ? '#fff' : '#9ca3af',
            border: 'none',
            cursor: 'pointer',
          }}
          title="Toggle auto-advance"
        >
          Auto
        </button>
      </div>

      {/* Prompt display */}
      <PromptDisplay
        displayText={activePrompt.displayText}
        expectedText={activePrompt.expectedText}
        cap413={activePrompt.cap413}
        flash={flash}
        rawTranscript={transcript}
        correctedTranscript={correctedTranscript}
        pressing={pressing}
        processing={processing}
      />

      {/* Debug panel — shown when auto-advance is off */}
      {!autoAdvance && (
        <div className="flex-1 overflow-y-auto px-4 py-3 text-xs" style={{ color: '#9ca3af' }}>
          {(heardTranscript || correctedTranscript) && (
            <div
              className="rounded-lg p-3 mb-4 space-y-1"
              style={{ backgroundColor: '#0d1526', border: '1px solid #1a2236' }}
            >
              <div>
                <span style={{ color: '#4b5563' }}>Expected: </span>
                <span style={{ color: '#e5e7eb' }}>{activePrompt.expectedText}</span>
              </div>
              <div>
                <span style={{ color: '#4b5563' }}>Heard: </span>
                <span style={{ color: '#f9a8d4' }}>{heardTranscript}</span>
              </div>
              <div>
                <span style={{ color: '#4b5563' }}>Corrected: </span>
                <span style={{ color: '#6ee7b7' }}>{correctedTranscript}</span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* PTT area */}
      <div className="flex flex-col items-center pb-10 pt-2 flex-shrink-0">
        <div className="h-5 flex items-center mb-2">
          {pressing && (
            <p className="text-xs animate-pulse" style={{ color: '#f87171' }}>
              Transmitting
            </p>
          )}
          {processing && (
            <p className="text-xs animate-pulse" style={{ color: '#60a5fa' }}>
              Processing
            </p>
          )}
        </div>
        <div className="flex items-center gap-6">
          <button
            onClick={() => {
              void loadCorrections();
              abortTransmission();
              clearTranscript();
              setCorrectedTranscript('');
              setHeardTranscript('');
              setFlash(null);
              advancingRef.current = false;
              setWaitingForManualAdvance(false);
            }}
            className="text-sm w-14 text-center"
            style={{
              color: autoAdvance ? 'transparent' : '#4b5563',
              background: 'none',
              border: 'none',
              cursor: autoAdvance ? 'default' : 'pointer',
              pointerEvents: autoAdvance ? 'none' : 'auto',
            }}
            aria-hidden={autoAdvance}
          >
            ↺ Retry
          </button>
          <PTTButton
            pressing={pressing}
            processing={processing}
            onBeginTransmission={beginTransmission}
            onEndTransmission={endTransmission}
          />
          <button
            onClick={handleSkip}
            className="text-sm w-14 text-center"
            style={{ color: waitingForManualAdvance ? '#9ca3af' : '#4b5563', background: 'none', border: 'none', cursor: 'pointer' }}
          >
            {waitingForManualAdvance ? 'Next →' : 'Skip'}
          </button>
        </div>
      </div>

      {/* Debug panel — shown when auto-advance is off */}
      {!autoAdvance && (
        <div className="flex-1 overflow-y-auto px-4 py-3 text-xs" style={{ color: '#9ca3af' }}>
          {captureLog.length > 0 && (
            <>
              <p className="mb-2 uppercase tracking-wide" style={{ color: '#4b5563', fontSize: '0.65rem' }}>
                Recent captures
              </p>
              <div className="space-y-2">
                {captureLog.map((entry, i) => {
                  const borderColor =
                    entry.result === 'match' ? '#16a34a' :
                    entry.result === 'corrected' ? '#1d4ed8' : '#b45309';
                  return (
                    <div
                      key={i}
                      role="button"
                      tabIndex={0}
                      className="rounded p-2 space-y-0.5"
                      style={{ backgroundColor: '#0d1526', borderLeft: `2px solid ${borderColor}`, cursor: 'pointer' }}
                      onClick={() => {
                        abortTransmission();
                        clearTranscript();
                        setCorrectedTranscript('');
                        setHeardTranscript('');
                        setFlash(null);
                        advancingRef.current = false;
                        setWaitingForManualAdvance(false);
                        overridePromptRef.current = entry.prompt;
                        setOverridePrompt(entry.prompt);
                      }}
                      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') e.currentTarget.click(); }}
                    >
                      <div>
                        <span style={{ color: '#4b5563' }}>E: </span>
                        <span style={{ color: '#e5e7eb' }}>{entry.prompt.expectedText}</span>
                      </div>
                      <div>
                        <span style={{ color: '#4b5563' }}>H: </span>
                        <span style={{ color: '#f9a8d4' }}>{entry.heard}</span>
                      </div>
                      {entry.heard !== entry.corrected && (
                        <div>
                          <span style={{ color: '#4b5563' }}>C: </span>
                          <span style={{ color: '#6ee7b7' }}>{entry.corrected}</span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
