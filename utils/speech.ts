import type { LanguageOption } from './types';

export function canSpeak(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function stopSpeaking(): void {
  if (!canSpeak()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore speech synthesis errors on restricted environments.
  }
}

export function speakText(
  text: string,
  language: LanguageOption,
  onEnd?: () => void,
): boolean {
  if (!canSpeak() || !text.trim()) return false;

  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);

    // Strip excessive markdown characters for smoother listening.
    utterance.text = text
      .replace(/```[\s\S]*?```/g, ' code block omitted ')
      .replace(/[`*_>#~]/g, '')
      .trim();

    const voices = window.speechSynthesis.getVoices();
    if (language === 'Sinhala') {
      utterance.lang = 'si-LK';
      const sinhalaVoice = voices.find((v) =>
        v.lang.toLowerCase().startsWith('si'),
      );
      if (sinhalaVoice) utterance.voice = sinhalaVoice;
    } else {
      utterance.lang = 'en-US';
      const engVoice =
        voices.find((v) => v.lang === 'en-US') ??
        voices.find((v) => v.lang.toLowerCase().startsWith('en'));
      if (engVoice) utterance.voice = engVoice;
    }

    utterance.rate = 0.98;
    utterance.onend = () => onEnd?.();
    utterance.onerror = () => onEnd?.();
    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    onEnd?.();
    return false;
  }
}
