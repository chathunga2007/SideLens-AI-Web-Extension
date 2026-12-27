import type { MicLanguage } from './types';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  readonly length: number;
  [index: number]: SpeechRecognitionAlternativeLike | undefined;
}

interface SpeechRecognitionResultListLike {
  readonly length: number;
  [index: number]: SpeechRecognitionResultLike | undefined;
}

interface SpeechRecognitionEventLike extends Event {
  resultIndex: number;
  results: SpeechRecognitionResultListLike;
}

interface SpeechRecognitionErrorEventLike extends Event {
  error: string;
}

interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

interface WindowWithSpeech extends Window {
  SpeechRecognition?: SpeechRecognitionConstructor;
  webkitSpeechRecognition?: SpeechRecognitionConstructor;
}

function getConstructor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const win = window as WindowWithSpeech;
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

export function canUseVoiceInput(): boolean {
  return getConstructor() !== null;
}

export interface VoiceInputCallbacks {
  language: MicLanguage;
  onFinalText: (text: string) => void;
  onInterimText?: (text: string) => void;
  onError: (message: string) => void;
  onStateChange: (listening: boolean) => void;
}

export interface VoiceInputController {
  start: () => void;
  stop: () => void;
}

function mapRecognitionError(code: string): string {
  switch (code) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'Microphone access blocked. Allow microphone permission for SideLens AI in Chrome site settings and try again.';
    case 'no-speech':
      return 'No speech detected. Speak closer to your microphone and try again.';
    case 'audio-capture':
      return 'No working microphone found on this device.';
    case 'network':
      return 'Voice recognition requires an active internet connection.';
    default:
      return '';
  }
}

export function createVoiceInput(
  callbacks: VoiceInputCallbacks,
): VoiceInputController | null {
  const Ctor = getConstructor();
  if (!Ctor) return null;

  let recognition: SpeechRecognitionInstance | null = null;

  const stop = () => {
    if (!recognition) return;
    try {
      recognition.stop();
    } catch {
      // Already stopped.
    }
  };

  const start = () => {
    stop();
    const instance = new Ctor();
    instance.lang = callbacks.language;
    instance.continuous = true;
    instance.interimResults = true;

    instance.onresult = (event) => {
      let interim = '';
      let finalChunk = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        const transcript = result?.[0]?.transcript ?? '';
        if (!transcript) continue;
        if (result?.isFinal) {
          finalChunk += transcript;
        } else {
          interim += transcript;
        }
      }
      if (finalChunk.trim()) {
        callbacks.onFinalText(finalChunk.trim());
      }
      callbacks.onInterimText?.(interim.trim());
    };

    instance.onerror = (event) => {
      if (event.error === 'aborted') return;
      const friendly = mapRecognitionError(event.error);
      if (friendly) callbacks.onError(friendly);
    };

    instance.onend = () => {
      callbacks.onInterimText?.('');
      callbacks.onStateChange(false);
      recognition = null;
    };

    recognition = instance;
    try {
      instance.start();
      callbacks.onStateChange(true);
    } catch {
      recognition = null;
      callbacks.onStateChange(false);
      callbacks.onError('Could not start microphone dictation.');
    }
  };

  return { start, stop };
}
