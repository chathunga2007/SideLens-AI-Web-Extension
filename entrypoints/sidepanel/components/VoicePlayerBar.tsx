import React, { useEffect, useState } from 'react';
import { Pause, Play, Square, Volume2 } from 'lucide-react';
import {
  stopSpeaking,
  subscribeSpeechState,
  togglePauseSpeech,
  type SpeechSnapshot,
} from '../../../utils/speech';

export const VoicePlayerBar: React.FC = () => {
  const [speech, setSpeech] = useState<SpeechSnapshot>({
    status: 'idle',
    activeId: null,
    label: '',
    rate: 1.0,
    voiceLabel: '',
  });

  useEffect(() => {
    return subscribeSpeechState(setSpeech);
  }, []);

  if (speech.status === 'idle') return null;

  const isPaused = speech.status === 'paused';

  return (
    <div className="shrink-0 border-t border-white/[0.08] bg-[#070B14]/95 px-3 py-1.5 backdrop-blur-md animate-fade-up">
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <div className="accent-pill-active flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border">
            {isPaused ? (
              <Volume2 className="h-3.5 w-3.5 accent-text opacity-70" />
            ) : (
              <span className="flex h-3 items-end gap-[2px]">
                <span className="voice-bar h-2 w-[2px] rounded-full bg-current accent-text" />
                <span className="voice-bar voice-bar-2 h-3 w-[2px] rounded-full bg-current accent-text" />
                <span className="voice-bar voice-bar-3 h-1.5 w-[2px] rounded-full bg-current accent-text" />
              </span>
            )}
          </div>
          <div className="min-w-0">
            <div className="truncate text-[10.5px] font-semibold text-slate-100">
              {isPaused ? 'Paused' : 'Speaking'} • {speech.label}
            </div>
            <div className="truncate text-[9.5px] text-slate-400">
              {speech.voiceLabel} • {speech.rate.toFixed(2).replace(/\.00$/, '')}x
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={togglePauseSpeech}
            title={isPaused ? 'Resume voice' : 'Pause voice'}
            className="flex h-6 w-6 items-center justify-center rounded-md border border-white/10 bg-white/[0.06] text-slate-100 transition-colors hover:bg-white/15"
          >
            {isPaused ? (
              <Play className="h-3 w-3 fill-current" />
            ) : (
              <Pause className="h-3 w-3 fill-current" />
            )}
          </button>
          <button
            type="button"
            onClick={stopSpeaking}
            title="Stop speaking"
            className="flex h-6 w-6 items-center justify-center rounded-md border border-rose-400/35 bg-rose-500/15 text-rose-200 transition-colors hover:bg-rose-500/25"
          >
            <Square className="h-2.5 w-2.5 fill-current" />
          </button>
        </div>
      </div>
    </div>
  );
};
