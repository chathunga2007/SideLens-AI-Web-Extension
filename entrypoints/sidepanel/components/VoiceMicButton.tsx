import React, { useEffect, useRef, useState } from 'react';
import { Mic, MicOff } from 'lucide-react';
import {
  canUseVoiceInput,
  createVoiceInput,
  type VoiceInputController,
} from '../../../utils/voiceInput';
import type { MicLanguage } from '../../../utils/types';

interface VoiceMicButtonProps {
  language: MicLanguage;
  onTranscript: (text: string) => void;
  onInterim?: (text: string) => void;
  onError: (message: string) => void;
  size?: 'sm' | 'md';
  className?: string;
}

export const VoiceMicButton: React.FC<VoiceMicButtonProps> = ({
  language,
  onTranscript,
  onInterim,
  onError,
  size = 'md',
  className = '',
}) => {
  const [listening, setListening] = useState(false);
  const controllerRef = useRef<VoiceInputController | null>(null);
  const callbacksRef = useRef({ onTranscript, onInterim, onError });

  callbacksRef.current = { onTranscript, onInterim, onError };

  useEffect(() => {
    return () => {
      controllerRef.current?.stop();
      controllerRef.current = null;
    };
  }, []);

  if (!canUseVoiceInput()) return null;

  const handleToggle = () => {
    if (listening) {
      controllerRef.current?.stop();
      return;
    }

    const controller = createVoiceInput({
      language,
      onFinalText: (text) => callbacksRef.current.onTranscript(text),
      onInterimText: (text) => callbacksRef.current.onInterim?.(text),
      onError: (msg) => callbacksRef.current.onError(msg),
      onStateChange: (active) => setListening(active),
    });

    if (!controller) {
      onError('Voice dictation is not supported in this browser.');
      return;
    }

    controllerRef.current = controller;
    controller.start();
  };

  const dims = size === 'sm' ? 'h-[26px] w-[26px]' : 'h-[36px] w-[36px]';
  const iconDims = size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4';

  return (
    <button
      type="button"
      onClick={handleToggle}
      title={
        listening
          ? 'Stop voice input'
          : `Voice input (${language === 'si-LK' ? 'Sinhala' : 'English'})`
      }
      className={`relative flex shrink-0 items-center justify-center rounded-xl border transition-all ${dims} ${
        listening
          ? 'border-rose-400/60 bg-rose-500/25 text-rose-200 shadow-[0_0_16px_rgba(244,63,94,0.38)]'
          : 'border-white/10 bg-white/[0.04] text-slate-300 hover:border-white/25 hover:bg-white/[0.09] hover:text-white'
      } ${className}`}
    >
      {listening && (
        <span className="absolute inset-0 rounded-xl border border-rose-400/50 animate-ping" />
      )}
      {listening ? (
        <MicOff className={`${iconDims} relative`} />
      ) : (
        <Mic className={`${iconDims} relative`} />
      )}
    </button>
  );
};
