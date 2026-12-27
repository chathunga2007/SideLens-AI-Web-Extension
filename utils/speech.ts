import type { LanguageOption } from './types';

export interface SpeechSnapshot {
  status: 'idle' | 'speaking' | 'paused';
  activeId: string | null;
  label: string;
  rate: number;
  voiceLabel: string;
}

type SnapshotListener = (snapshot: SpeechSnapshot) => void;

const SINHALA_SCRIPT_REGEX = /[\u0D80-\u0DFF]/;

let currentSnapshot: SpeechSnapshot = {
  status: 'idle',
  activeId: null,
  label: '',
  rate: 1.0,
  voiceLabel: '',
};

const listeners = new Set<SnapshotListener>();

function emitSnapshot(next: SpeechSnapshot): void {
  currentSnapshot = next;
  for (const listener of listeners) {
    listener(next);
  }
}

export function subscribeSpeechState(listener: SnapshotListener): () => void {
  listeners.add(listener);
  listener(currentSnapshot);
  return () => listeners.delete(listener);
}

export function canSpeak(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function hasSinhalaScript(text: string): boolean {
  return SINHALA_SCRIPT_REGEX.test(text);
}

export function loadAvailableVoices(): Promise<SpeechSynthesisVoice[]> {
  if (!canSpeak()) return Promise.resolve([]);

  const existing = window.speechSynthesis.getVoices();
  if (existing.length > 0) {
    return Promise.resolve(existing);
  }

  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      window.speechSynthesis.removeEventListener('voiceschanged', finish);
      resolve(window.speechSynthesis.getVoices());
    };
    window.speechSynthesis.addEventListener('voiceschanged', finish);
    window.setTimeout(finish, 900);
  });
}

function cleanTextForSpeech(raw: string): string {
  return raw
    .replace(/```[\s\S]*?```/g, ' code block omitted. ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/https?:\/\/\S+/g, ' link ')
    .replace(/[*_>#~|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function pickBestVoice(
  voices: SpeechSynthesisVoice[],
  preferredVoiceName: string,
  preferSinhala: boolean,
): { voice: SpeechSynthesisVoice | null; missingSinhala: boolean } {
  if (voices.length === 0) {
    return { voice: null, missingSinhala: preferSinhala };
  }

  if (preferSinhala) {
    const exactPref = preferredVoiceName
      ? voices.find(
          (v) =>
            (v.voiceURI === preferredVoiceName || v.name === preferredVoiceName) &&
            v.lang.toLowerCase().startsWith('si'),
        )
      : undefined;
    if (exactPref) return { voice: exactPref, missingSinhala: false };

    const sinhalaVoice =
      voices.find((v) => v.lang.toLowerCase() === 'si-lk') ??
      voices.find((v) => v.lang.toLowerCase().startsWith('si')) ??
      voices.find((v) => v.name.toLowerCase().includes('sinhala'));

    if (sinhalaVoice) {
      return { voice: sinhalaVoice, missingSinhala: false };
    }
    return {
      voice:
        voices.find((v) => v.lang.toLowerCase().startsWith('en')) ??
        voices[0] ??
        null,
      missingSinhala: true,
    };
  }

  if (preferredVoiceName) {
    const chosen = voices.find(
      (v) => v.voiceURI === preferredVoiceName || v.name === preferredVoiceName,
    );
    if (chosen) return { voice: chosen, missingSinhala: false };
  }

  const naturalEnglish =
    voices.find(
      (v) =>
        v.lang.toLowerCase() === 'en-us' &&
        /google|natural|aria|jenny|guy|neural/i.test(v.name),
    ) ??
    voices.find((v) => v.lang.toLowerCase() === 'en-gb') ??
    voices.find((v) => v.lang.toLowerCase().startsWith('en')) ??
    voices[0] ??
    null;

  return { voice: naturalEnglish, missingSinhala: false };
}

export interface SpeakOptions {
  id: string;
  text: string;
  language?: LanguageOption;
  preferredVoiceName?: string;
  rate?: number;
  label?: string;
  onFallbackWarning?: (msg: string) => void;
}

export async function speakWithOptions(options: SpeakOptions): Promise<boolean> {
  if (!canSpeak()) return false;
  const cleaned = cleanTextForSpeech(options.text);
  if (!cleaned) return false;

  try {
    window.speechSynthesis.cancel();
    const voices = await loadAvailableVoices();
    const preferSinhala =
      options.language === 'Sinhala' || hasSinhalaScript(cleaned);

    const { voice, missingSinhala } = pickBestVoice(
      voices,
      options.preferredVoiceName ?? '',
      preferSinhala,
    );

    if (missingSinhala) {
      options.onFallbackWarning?.(
        'Sinhala voice pack not installed on this OS — using fallback voice.',
      );
    }

    const rate = Math.min(2.0, Math.max(0.75, options.rate ?? 1.0));
    const utterance = new SpeechSynthesisUtterance(cleaned);
    utterance.rate = rate;
    utterance.pitch = 1.0;

    if (voice) {
      utterance.voice = voice;
      utterance.lang = voice.lang;
    } else {
      utterance.lang = preferSinhala ? 'si-LK' : 'en-US';
    }

    const shortLabel =
      options.label ||
      (cleaned.length > 34 ? `${cleaned.slice(0, 34)}...` : cleaned);
    const voiceLabel = voice?.name
      ? voice.name.replace(/Microsoft |Google /g, '').slice(0, 22)
      : preferSinhala
        ? 'Sinhala'
        : 'Default';

    utterance.onstart = () => {
      emitSnapshot({
        status: 'speaking',
        activeId: options.id,
        label: shortLabel,
        rate,
        voiceLabel,
      });
    };

    utterance.onpause = () => {
      emitSnapshot({
        ...currentSnapshot,
        status: 'paused',
      });
    };

    utterance.onresume = () => {
      emitSnapshot({
        ...currentSnapshot,
        status: 'speaking',
      });
    };

    utterance.onend = () => {
      emitSnapshot({
        status: 'idle',
        activeId: null,
        label: '',
        rate,
        voiceLabel: '',
      });
    };

    utterance.onerror = () => {
      emitSnapshot({
        status: 'idle',
        activeId: null,
        label: '',
        rate,
        voiceLabel: '',
      });
    };

    emitSnapshot({
      status: 'speaking',
      activeId: options.id,
      label: shortLabel,
      rate,
      voiceLabel,
    });

    // Chrome bug workaround: resume before speaking in case synthesis got stuck paused.
    window.speechSynthesis.resume();
    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    stopSpeaking();
    return false;
  }
}

export function togglePauseSpeech(): void {
  if (!canSpeak()) return;
  try {
    if (window.speechSynthesis.paused) {
      window.speechSynthesis.resume();
      emitSnapshot({ ...currentSnapshot, status: 'speaking' });
    } else if (window.speechSynthesis.speaking) {
      window.speechSynthesis.pause();
      emitSnapshot({ ...currentSnapshot, status: 'paused' });
    }
  } catch {
    stopSpeaking();
  }
}

export function stopSpeaking(): void {
  if (!canSpeak()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore cancel errors.
  }
  emitSnapshot({
    status: 'idle',
    activeId: null,
    label: '',
    rate: currentSnapshot.rate,
    voiceLabel: '',
  });
}
