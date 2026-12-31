import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Volume2, VolumeX } from 'lucide-react';
import { gentleVibrate, soundEngine } from '../utils/audio';

interface OnboardingProps {
  soundOn: boolean;
  onToggleSound: () => void;
  onComplete: () => void;
}

export const Onboarding: React.FC<OnboardingProps> = ({ soundOn, onToggleSound, onComplete }) => {
  const [step, setStep] = useState(0);
  const [holding, setHolding] = useState(false);
  const [progress, setProgress] = useState(0); // 0 to 100
  const holdTimer = useRef<number | null>(null);

  useEffect(() => {
    if (!holding) {
      if (holdTimer.current) window.clearInterval(holdTimer.current);
      return;
    }
    if (soundOn) soundEngine.playSoftNote(0);
    holdTimer.current = window.setInterval(() => {
      setProgress((p) => {
        if (p >= 100) {
          setHolding(false);
          gentleVibrate([30, 40, 30]);
          if (soundOn) soundEngine.playSoftNote(2);
          return 100;
        }
        return p + 2.5; // ~4 seconds smooth hold
      });
    }, 100);
    return () => {
      if (holdTimer.current) window.clearInterval(holdTimer.current);
    };
  }, [holding, soundOn]);

  const radius = 84;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (progress / 100) * circumference;

  return (
    <div className="min-h-screen flex flex-col justify-between" style={{ color: 'var(--ink)' }}>
      {/* Clean top bar */}
      <header className="w-full max-w-5xl mx-auto px-6 py-5 flex items-center justify-between">
        <span className="font-display text-2xl font-medium tracking-tight" style={{ color: 'var(--accent)' }}>
          Aura
        </span>
        <div className="flex items-center gap-3 text-xs" style={{ color: 'var(--ink-muted)' }}>
          <div className="flex items-center gap-1.5">
            {[0, 1, 2].map((i) => (
              <span
                key={i}
                className="h-2 rounded-full transition-all duration-300"
                style={{
                  width: step === i ? 20 : 8,
                  backgroundColor: step === i ? 'var(--accent)' : 'var(--border)',
                }}
              />
            ))}
          </div>
          <button
            type="button"
            onClick={onToggleSound}
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-full border cursor-pointer aura-btn-press"
            style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--ink-muted)' }}
            aria-label={soundOn ? 'Turn sound off' : 'Turn sound on'}
          >
            {soundOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </button>
        </div>
      </header>

      {/* Interactive 3-step welcome — NO 4-world preview! */}
      <main className="flex-1 w-full max-w-4xl mx-auto px-6 py-6 flex items-center justify-center">
        {step === 0 && (
          <div className="w-full grid grid-cols-1 lg:grid-cols-2 gap-10 items-center">
            <div className="space-y-5 text-center lg:text-left">
              <h1 className="font-display text-4xl sm:text-5xl font-normal leading-tight tracking-tight">
                A quiet, lively space to put things down.
              </h1>
              <p className="text-base leading-relaxed" style={{ color: 'var(--ink-muted)' }}>
                {progress >= 100
                  ? 'Nice. Your breath is ready whenever you are.'
                  : holding
                    ? 'Keep holding gently… breathe in, then soften your shoulders.'
                    : 'Press and hold the orb for one slow breath — or skip right in.'}
              </p>
              <div className="flex flex-wrap justify-center lg:justify-start items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="min-h-[46px] px-6 rounded-xl text-sm font-semibold inline-flex items-center gap-2 cursor-pointer aura-btn-press"
                  style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
                >
                  <span>{progress >= 100 ? 'Continue' : 'Skip ahead'}</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Interactive Press & Hold Orb */}
            <div className="flex flex-col items-center gap-4">
              <button
                type="button"
                onMouseDown={() => progress < 100 && setHolding(true)}
                onMouseUp={() => setHolding(false)}
                onMouseLeave={() => setHolding(false)}
                onTouchStart={() => progress < 100 && setHolding(true)}
                onTouchEnd={() => setHolding(false)}
                className="relative h-56 w-56 flex items-center justify-center select-none cursor-pointer touch-none"
                aria-label="Hold to take a calm breath"
              >
                {holding && (
                  <span
                    className="absolute inset-4 rounded-full aura-ripple"
                    style={{ backgroundColor: 'var(--accent-soft)' }}
                  />
                )}
                <svg className="absolute inset-0 h-full w-full -rotate-90" viewBox="0 0 200 200">
                  <circle cx="100" cy="100" r={radius} stroke="var(--border)" strokeWidth="6" fill="none" />
                  <circle
                    cx="100"
                    cy="100"
                    r={radius}
                    stroke={progress >= 100 ? 'var(--amber)' : 'var(--accent)'}
                    strokeWidth="8"
                    strokeLinecap="round"
                    fill="none"
                    strokeDasharray={circumference}
                    strokeDashoffset={strokeDashoffset}
                    className="transition-all duration-150"
                  />
                </svg>
                <div
                  className="h-36 w-36 rounded-full flex flex-col items-center justify-center transition-transform duration-300"
                  style={{
                    backgroundColor: progress >= 100 ? 'var(--amber-soft)' : 'var(--accent-soft)',
                    color: progress >= 100 ? 'var(--amber-ink)' : 'var(--accent)',
                    transform: holding ? 'scale(1.12)' : 'scale(1)',
                  }}
                >
                  <span className="font-display text-2xl">
                    {progress >= 100 ? 'Ready' : holding ? 'Breathe…' : 'Hold me'}
                  </span>
                </div>
              </button>
              <p className="text-xs" style={{ color: 'var(--ink-subtle)' }}>
                Sound stays off unless you tap the speaker above.
              </p>
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="w-full max-w-2xl space-y-6">
            <h1 className="font-display text-4xl font-normal leading-tight">
              Your words stay with you.
            </h1>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="aura-card p-5 space-y-1.5">
                <p className="font-display text-lg" style={{ color: 'var(--accent)' }}>Private by default</p>
                <p className="text-sm" style={{ color: 'var(--ink-muted)' }}>
                  Everything lives on this device. No account, no ads, no tracking.
                </p>
              </div>
              <div className="aura-card p-5 space-y-1.5">
                <p className="font-display text-lg" style={{ color: 'var(--sky)' }}>Honest friend</p>
                <p className="text-sm" style={{ color: 'var(--ink-muted)' }}>
                  AI reflects only when you tap <strong>Reflect</strong> — warm, sympathetic, and never a yes-man.
                </p>
              </div>
              <div className="aura-card p-5 space-y-1.5">
                <p className="font-display text-lg" style={{ color: 'var(--amber-ink)' }}>No streaks</p>
                <p className="text-sm" style={{ color: 'var(--ink-muted)' }}>
                  Playful calm tools, grounding games, and therapy prep with zero guilt.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setStep(0)}
                className="min-h-[44px] px-4 rounded-xl border text-sm cursor-pointer"
                style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--ink-muted)' }}
              >
                Back
              </button>
              <button
                type="button"
                onClick={() => setStep(2)}
                className="min-h-[44px] px-6 rounded-xl text-sm font-semibold inline-flex items-center gap-2 cursor-pointer aura-btn-press"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
              >
                <span>One last note</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="aura-card w-full max-w-xl p-8 space-y-6">
            <h1 className="font-display text-3xl sm:text-4xl font-normal leading-tight">
              Before you begin.
            </h1>
            <div className="space-y-3 text-base leading-relaxed" style={{ color: 'var(--ink-muted)' }}>
              <p>
                Aura is built for <strong style={{ color: 'var(--ink)' }}>adults (18+)</strong>. It is not a therapist, doctor, or emergency service, and never diagnoses or suggests medicine.
              </p>
              <p>
                Aura is an AI and can be wrong. We included a few made-up sample entries so you can tap around and try everything right away.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="min-h-[44px] px-4 rounded-xl border text-sm cursor-pointer"
                style={{ borderColor: 'var(--border)', color: 'var(--ink-muted)' }}
              >
                Back
              </button>
              <button
                type="button"
                onClick={onComplete}
                className="min-h-[48px] px-7 rounded-xl text-sm font-semibold cursor-pointer aura-btn-press"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
              >
                I understand, let me in
              </button>
            </div>
          </div>
        )}
      </main>

      <footer
        className="w-full border-t py-4 px-6"
        style={{ borderColor: 'var(--border-subtle)', color: 'var(--ink-subtle)' }}
      >
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs tabular-nums">
          <span>Need real human help now?</span>
          <span aria-hidden="true">·</span>
          <span>
            Tele-MANAS: <a href="tel:14416" className="underline underline-offset-2 font-medium" style={{ color: 'var(--ink-muted)' }}>14416</a> / <a href="tel:18008914416" className="underline underline-offset-2 font-medium" style={{ color: 'var(--ink-muted)' }}>1-800-891-4416</a>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Emergency: <a href="tel:112" className="underline underline-offset-2 font-medium" style={{ color: 'var(--ink-muted)' }}>112</a>
          </span>
        </div>
      </footer>
    </div>
  );
};
