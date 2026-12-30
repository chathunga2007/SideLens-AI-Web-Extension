import React, { useCallback, useEffect, useState } from 'react';
import ReactDOM from 'react-dom/client';
import { CheckCircle2, Mic, ShieldAlert } from 'lucide-react';
import '../sidepanel/style.css';

type MicStatus = 'idle' | 'requesting' | 'granted' | 'denied';

function MicSetupApp() {
  const [status, setStatus] = useState<MicStatus>('idle');
  const [detail, setDetail] = useState(
    'Browser side panels cannot display the microphone prompt directly. Click Allow when prompted below to enable voice dictation in SideLens AI.',
  );

  const requestMic = useCallback(async () => {
    setStatus('requesting');
    setDetail('Waiting for your browser microphone prompt...');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      for (const track of stream.getTracks()) {
        track.stop();
      }
      setStatus('granted');
      setDetail(
        'Microphone access granted! You can return to the SideLens AI side panel and use the mic button anytime.',
      );
      window.setTimeout(() => {
        window.close();
      }, 1800);
    } catch (err) {
      const name = err instanceof DOMException ? err.name : '';
      setStatus('denied');
      if (name === 'NotFoundError') {
        setDetail('No microphone device was detected on your computer.');
      } else {
        setDetail(
          'Microphone permission is blocked. Click the lock/tune icon in your browser address bar, set Microphone to Allow, then click Retry below.',
        );
      }
    }
  }, []);

  useEffect(() => {
    void requestMic();
  }, [requestMic]);

  return (
    <div className="sidelens-shell flex min-h-screen w-full items-center justify-center p-6">
      <div className="aurora-orb aurora-orb-1" aria-hidden="true" />
      <div className="aurora-orb aurora-orb-2" aria-hidden="true" />
      <div className="aurora-grid" aria-hidden="true" />

      <div className="glass-modal w-full max-w-md space-y-5 rounded-3xl p-7 text-center animate-fade-up">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-white/15 bg-white/[0.06] shadow-[0_0_32px_rgba(34,211,238,0.22)]">
          {status === 'granted' ? (
            <CheckCircle2 className="h-8 w-8 text-emerald-300" />
          ) : status === 'denied' ? (
            <ShieldAlert className="h-8 w-8 text-rose-300" />
          ) : (
            <Mic className="h-8 w-8 text-cyan-300" />
          )}
        </div>

        <div className="space-y-1.5">
          <h1 className="accent-title-gradient text-2xl font-bold tracking-tight">
            {status === 'granted'
              ? 'Microphone Enabled!'
              : status === 'denied'
                ? 'Permission Needed'
                : 'Enable SideLens AI Mic'}
          </h1>
          <p className="text-sm leading-relaxed text-slate-300">{detail}</p>
        </div>

        <div className="flex flex-col gap-2.5 pt-1">
          {status !== 'granted' && (
            <button
              type="button"
              onClick={() => void requestMic()}
              disabled={status === 'requesting'}
              className="accent-btn w-full rounded-xl px-4 py-2.5 text-sm font-bold"
            >
              {status === 'requesting'
                ? 'Waiting for permission...'
                : 'Allow Microphone Access'}
            </button>
          )}
          <button
            type="button"
            onClick={() => window.close()}
            className="glass-chip w-full rounded-xl px-4 py-2 text-xs font-semibold text-slate-200"
          >
            {status === 'granted' ? 'Close Tab' : 'Cancel'}
          </button>
        </div>

        <p className="text-[11px] leading-relaxed text-slate-400">
          Note: On Brave, make sure Google services for speech are enabled if
          dictation still reports a network or service error.
        </p>
      </div>
    </div>
  );
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <MicSetupApp />
  </React.StrictMode>,
);
