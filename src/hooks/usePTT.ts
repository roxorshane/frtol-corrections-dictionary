import { useState, useRef, useCallback, useEffect } from 'react';

// Module-level so only one recognition session is ever active
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let activeRec: any = null;

export function usePTT() {
  const [pressing, setPressing] = useState(false);
  const [transcript, setTranscript] = useState('');
  const completedTextRef = useRef('');
  const pressingRef = useRef(false);
  const transcriptRef = useRef('');

  useEffect(() => {
    transcriptRef.current = transcript;
  }, [transcript]);

  // Abort any active session on unmount
  useEffect(() => {
    return () => {
      if (activeRec) {
        try { activeRec.abort(); } catch (_) { /* ignore */ }
        activeRec = null;
      }
    };
  }, []);

  const startSession = useCallback(() => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const SR = (window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition;
    if (!SR) return;

    if (activeRec) {
      try { activeRec.abort(); } catch (_) { /* ignore */ }
      activeRec = null;
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const rec: any = new SR();
    rec.lang = 'en-GB';
    rec.continuous = false;    // KEY: non-continuous — fixes Android
    rec.interimResults = true; // Live feedback while speaking

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    rec.onresult = (event: any) => {
      if (rec !== activeRec) return;
      const current: string = event.results[0][0].transcript;
      const completed = completedTextRef.current;
      const full = completed ? `${completed} ${current}`.trim() : current.trim();
      setTranscript(full); // RAW — no corrections applied
    };

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    rec.onerror = (event: any) => {
      if (rec !== activeRec) return;
      if (event.error === 'no-speech' || event.error === 'aborted') return;
      console.error('PTT error:', event.error);
    };

    rec.onend = () => {
      if (rec !== activeRec) return;
      activeRec = null;
      if (pressingRef.current) {
        // Still pressing — restart to capture more speech
        completedTextRef.current = transcriptRef.current;
        startSession();
      }
    };

    activeRec = rec;
    try {
      rec.start();
    } catch (e) {
      console.error('Failed to start PTT:', e);
      activeRec = null;
    }
  }, []);

  const beginTransmission = useCallback(() => {
    pressingRef.current = true;
    setPressing(true);
    completedTextRef.current = '';
    setTranscript('');
    startSession();
  }, [startSession]);

  const endTransmission = useCallback(() => {
    pressingRef.current = false;
    setPressing(false);
    if (activeRec) {
      try { activeRec.stop(); } catch (_) { /* ignore */ }
    }
  }, []);

  const clearTranscript = useCallback(() => {
    setTranscript('');
    completedTextRef.current = '';
  }, []);

  return { pressing, transcript, beginTransmission, endTransmission, clearTranscript };
}
