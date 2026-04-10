import { useState, useRef, useEffect, useCallback } from 'react';
import type { Prompt } from '../types';
import { usePTT } from '../hooks/usePTT';
import { supabase } from '../lib/supabase';
import PTTButton from './PTTButton';
import PromptDisplay from './PromptDisplay';

interface Props {
  category: string;
  prompts: Prompt[];
  onSampleSaved: () => void;
  onBack: () => void;
}

export default function CaptureSession({ category, prompts, onSampleSaved, onBack }: Props) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [flash, setFlash] = useState<'green' | 'amber' | null>(null);
  const [done, setDone] = useState(false);
  const [captureCount, setCaptureCount] = useState(0);
  const advancingRef = useRef(false);

  const { pressing, transcript, beginTransmission, endTransmission, clearTranscript } = usePTT();

  // Keep refs in sync so callbacks capture stable references
  const transcriptRef = useRef('');
  useEffect(() => { transcriptRef.current = transcript; }, [transcript]);

  const currentIndexRef = useRef(0);
  useEffect(() => { currentIndexRef.current = currentIndex; }, [currentIndex]);

  const doAdvance = useCallback(
    (fromIndex: number) => {
      advancingRef.current = false;
      clearTranscript();
      setFlash(null);
      const next = fromIndex + 1;
      if (next >= prompts.length) {
        setDone(true);
      } else {
        setCurrentIndex(next);
      }
    },
    [prompts.length, clearTranscript],
  );

  const handleRelease = useCallback(() => {
    if (advancingRef.current) return;
    endTransmission();

    const heard = transcriptRef.current.trim();
    const idx = currentIndexRef.current;
    const prompt = prompts[idx];

    advancingRef.current = true;

    if (heard) {
      const isMatch = heard.toLowerCase() === prompt.expectedText.toLowerCase();
      setFlash(isMatch ? 'green' : 'amber');

      void supabase
        .from('samples')
        .insert({
          expected: prompt.expectedText,
          heard,
          category: prompt.category,
          display_text: prompt.displayText,
        })
        .then(() => {
          onSampleSaved();
          setCaptureCount((prev) => prev + 1);
        });
    }

    setTimeout(() => doAdvance(idx), 500);
  }, [prompts, endTransmission, doAdvance, onSampleSaved]);

  const handleSkip = useCallback(() => {
    if (advancingRef.current) return;
    if (pressing) endTransmission();
    clearTranscript();
    advancingRef.current = true;
    const idx = currentIndexRef.current;
    setTimeout(() => doAdvance(idx), 100);
  }, [pressing, endTransmission, clearTranscript, doAdvance]);

  if (done) {
    return (
      <div
        className="min-h-screen text-white flex flex-col items-center justify-center p-6 text-center"
        style={{ backgroundColor: '#0a0f1a' }}
      >
        <div className="text-6xl mb-4" role="img" aria-label="complete">
          ✓
        </div>
        <h2 className="text-2xl font-bold mb-2">Category complete!</h2>
        <p className="text-sm mb-10" style={{ color: '#6b7280' }}>
          {captureCount} prompt{captureCount !== 1 ? 's' : ''} captured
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

  const prompt = prompts[currentIndex];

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
        <span className="flex-1 text-sm truncate" style={{ color: '#9ca3af' }}>
          {category}
        </span>
        <span className="text-sm tabular-nums flex-shrink-0" style={{ color: '#4b5563' }}>
          {currentIndex + 1}&thinsp;/&thinsp;{prompts.length}
        </span>
      </div>

      {/* Prompt display */}
      <PromptDisplay
        displayText={prompt.displayText}
        expectedText={prompt.expectedText}
        cap413={prompt.cap413}
        flash={flash}
        transcript={transcript}
        pressing={pressing}
      />

      {/* PTT area */}
      <div className="flex flex-col items-center pb-10 pt-2 flex-shrink-0">
        <div className="h-5 flex items-center mb-2">
          {pressing && (
            <p className="text-xs animate-pulse" style={{ color: '#f87171' }}>
              Transmitting\u2026
            </p>
          )}
        </div>
        <PTTButton
          pressing={pressing}
          onBeginTransmission={beginTransmission}
          onEndTransmission={handleRelease}
        />
        <button
          onClick={handleSkip}
          className="mt-5 text-sm"
          style={{ color: '#4b5563', background: 'none', border: 'none', cursor: 'pointer' }}
        >
          Skip
        </button>
      </div>
    </div>
  );
}
