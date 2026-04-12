import { useState, useRef, useCallback, useEffect } from 'react';

// Module-level so only one recognition session is ever active
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let activeRec: any = null;

export function usePTT(onComplete?: (transcript: string) => void) {
  const [pressing, setPressing] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [transcript, setTranscript] = useState('');
  const completedTextRef = useRef('');
  const pressingRef = useRef(false);
  const transcriptRef = useRef('');
  const onCompleteRef = useRef(onComplete);

  useEffect(() => { onCompleteRef.current = onComplete; }, [onComplete]);
  useEffect(() => { transcriptRef.current = transcript; }, [transcript]);

  // Abort any active session on unmount
  useEffect(() => {
    return () => {
      if (activeRec) {
        try { activeRec.abort(); } catch (_) { /* ignore */ console.log('PTT session aborted 1') }
        activeRec = null;
      }
    };
  }, []);

  const startSession = useCallback(() => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const SR = (window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition;
    if (!SR) return;

    if (activeRec) {
      try { activeRec.abort(); } catch (_) { /* ignore */ console.log('PTT session aborted 2') }
      activeRec = null;
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const rec: any = new SR();
    rec.lang = 'en-GB';
    rec.continuous = false;    // KEY: non-continuous — fixes Android
    rec.interimResults = true; // Live feedback while speaking

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    rec.onresult = (event: any) => {
      console.log('PTT onresult');
      if (rec !== activeRec) return;
      const current: string = event.results[0][0].transcript;
      const completed = completedTextRef.current;
      const full = completed ? `${completed} ${current}`.trim() : current.trim();
      setTranscript(full);
    };

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    rec.onerror = (event: any) => {
      console.log('PTT onerror');
      if (rec !== activeRec) return;
      if (event.error === 'no-speech' || event.error === 'aborted') return;
      console.error('PTT error:', event.error);
    };

    rec.onend = () => {
      console.log('PTT onend');
      if (rec !== activeRec) {
        console.log('rec !== activeRec');
        return;
      }
      activeRec = null;

      if (pressingRef.current) {
        // Still pressing — user paused mid-sentence, restart
        console.log('PTT still pressing');
        completedTextRef.current = transcriptRef.current;
        startSession();
      } else {
        console.log('PTT transmission completed');
        setProcessing(false);
        const final = transcriptRef.current.trim();
        if (onCompleteRef.current && final) {
          console.log('PTT calling onComplete with:', final);
          onCompleteRef.current(final);
        } else {
          console.log('PTT no transcript or onComplete');
        }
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
    console.log('PTT transmission started');
    pressingRef.current = true;
    setPressing(true);
    setProcessing(false);
    completedTextRef.current = '';
    setTranscript('');
    startSession();
  }, [startSession]);

  const endTransmission = useCallback(() => {
    console.log('PTT transmission ended');
    pressingRef.current = false;
    setPressing(false);
    setProcessing(true);

    // 500ms delay to catch trailing syllables
    setTimeout(() => {
      if (activeRec) {
        try { activeRec.stop(); } catch (_) { /* ignore */ }
      }
    }, 500);
  }, []);

  // Hard abort — no onComplete fired (used by Skip)
  const abortTransmission = useCallback(() => {
    pressingRef.current = false;
    setPressing(false);
    setProcessing(false);
    if (activeRec) {
      try { activeRec.abort(); } catch (_) { /* ignore */ }
      activeRec = null;
    }
    console.log('PTT transmission aborted');
  }, []);

  const clearTranscript = useCallback(() => {
    setTranscript('');
    completedTextRef.current = '';
  }, []);

  return { pressing, processing, transcript, beginTransmission, endTransmission, abortTransmission, clearTranscript };
}
