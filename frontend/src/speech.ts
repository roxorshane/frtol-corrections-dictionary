/**
 * Web Speech API wrapper.
 *
 * Works in Chrome and Edge.  Falls back gracefully when not supported.
 */

export interface SpeechOptions {
  onStart: () => void;
  onResult: (transcript: string, confidence: number) => void;
  onError: (message: string) => void;
  onEnd: () => void;
}

export function isSpeechSupported(): boolean {
  return 'SpeechRecognition' in window || 'webkitSpeechRecognition' in window;
}

export function createSpeechRecognizer(options: SpeechOptions): (() => void) | null {
  if (!isSpeechSupported()) {
    options.onError('Speech recognition is not supported in this browser. Please use Chrome or Edge.');
    return null;
  }

  const SpeechRecognition =
    (window as unknown as { SpeechRecognition?: typeof webkitSpeechRecognition }).SpeechRecognition ??
    window.webkitSpeechRecognition;

  const recognition = new SpeechRecognition();
  recognition.lang = 'en-US';
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;
  recognition.continuous = false;

  recognition.onstart = () => options.onStart();

  recognition.onresult = (event: SpeechRecognitionEvent) => {
    const result = event.results[0][0];
    options.onResult(result.transcript, result.confidence);
  };

  recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
    let msg = 'Speech recognition error';
    switch (event.error) {
      case 'no-speech':
        msg = 'No speech detected. Please try again.';
        break;
      case 'audio-capture':
        msg = 'No microphone found. Please check your audio input.';
        break;
      case 'not-allowed':
        msg = 'Microphone permission denied. Please allow microphone access.';
        break;
      case 'network':
        msg = 'Network error during speech recognition.';
        break;
    }
    options.onError(msg);
  };

  recognition.onend = () => options.onEnd();

  recognition.start();

  // Return a stop function
  return () => recognition.stop();
}
