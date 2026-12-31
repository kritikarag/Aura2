import React, { useState } from 'react';
import { ArrowLeft, X } from 'lucide-react';
import { EMOTION_FAMILIES } from '../data/content';
import type { EmotionFamily, NameItRecord } from '../types';
import { gentleVibrate } from '../utils/audio';

interface NameItModalProps {
  open: boolean;
  onClose: () => void;
  onSave: (record: NameItRecord) => void;
}

const WHEEL_SEGMENTS: { family: EmotionFamily; color: string; soft: string }[] = [
  { family: 'Low', color: '#4a72d4', soft: '#e8eefc' },
  { family: 'Angry', color: '#d66558', soft: '#fcebe8' },
  { family: 'Scared', color: '#d98a2b', soft: '#fdf2e2' },
  { family: 'Ashamed', color: '#7b61b8', soft: '#f0ebf9' },
  { family: 'Alone', color: '#1c7c6a', soft: '#e0f2ed' },
  { family: 'Flat', color: '#647b75', soft: '#ebf2ef' },
];

export const NameItModal: React.FC<NameItModalProps> = ({ open, onClose, onSave }) => {
  const [step, setStep] = useState<'rate1' | 'wheel' | 'word' | 'hint' | 'rate2'>('rate1');
  const [firstRating, setFirstRating] = useState(6);
  const [selectedFamily, setSelectedFamily] = useState(WHEEL_SEGMENTS[4]);
  const [word, setWord] = useState('');
  const [stuckHint, setStuckHint] = useState('');
  const [secondRating, setSecondRating] = useState(5);

  if (!open) return null;

  const resetAndClose = () => {
    setStep('rate1');
    setFirstRating(6);
    setWord('');
    setStuckHint('');
    setSecondRating(5);
    onClose();
  };

  const finish = () => {
    onSave({
      family: selectedFamily.family,
      word: word || EMOTION_FAMILIES[selectedFamily.family][0],
      firstRating,
      secondRating,
      stuckHint: stuckHint.trim() || undefined,
    });
    resetAndClose();
  };

  // SVG Radial Wheel Math (6 equal slices)
  const cx = 120;
  const cy = 120;
  const r = 104;
  const slices = WHEEL_SEGMENTS.map((seg, i) => {
    const startAngle = (i * 60 - 90) * (Math.PI / 180);
    const endAngle = ((i + 1) * 60 - 90) * (Math.PI / 180);
    const midAngle = ((i + 0.5) * 60 - 90) * (Math.PI / 180);
    const x1 = cx + r * Math.cos(startAngle);
    const y1 = cy + r * Math.sin(startAngle);
    const x2 = cx + r * Math.cos(endAngle);
    const y2 = cy + r * Math.sin(endAngle);
    const tx = cx + r * 0.64 * Math.cos(midAngle);
    const ty = cy + r * 0.64 * Math.sin(midAngle);
    const path = `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 0 1 ${x2} ${y2} Z`;
    return { ...seg, path, tx, ty };
  });

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-xs p-0 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Feeling wheel"
      onClick={resetAndClose}
    >
      <div
        className="w-full max-w-md rounded-t-3xl sm:rounded-3xl border p-6 space-y-5"
        style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--ink)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs font-medium" style={{ color: 'var(--accent)' }}>
              Name it · Feeling wheel
            </p>
            <h2 className="font-display text-2xl font-normal mt-0.5">
              {step === 'rate1' && 'How loud is it right now?'}
              {step === 'wheel' && 'Spin & pick a feeling family'}
              {step === 'word' && `Zoom into ${selectedFamily.family}`}
              {step === 'hint' && 'What does it make you want to do?'}
              {step === 'rate2' && 'Check the volume again'}
            </h2>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-full border cursor-pointer"
            style={{ borderColor: 'var(--border)', color: 'var(--ink-muted)' }}
            aria-label="Close Name it"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {step === 'rate1' && (
          <div className="space-y-5 py-2">
            <div
              className="h-28 w-28 mx-auto rounded-full flex items-center justify-center transition-transform duration-200"
              style={{
                backgroundColor: 'var(--accent-soft)',
                color: 'var(--accent)',
                transform: `scale(${0.75 + firstRating * 0.035})`,
              }}
            >
              <span className="font-display text-4xl tabular-nums">{firstRating}</span>
            </div>
            <input
              type="range"
              min={1}
              max={10}
              value={firstRating}
              onChange={(e) => setFirstRating(Number(e.target.value))}
              className="w-full accent-[var(--accent)] cursor-pointer"
            />
            <div className="flex justify-between text-xs" style={{ color: 'var(--ink-subtle)' }}>
              <span>1 · faint hum</span>
              <span>10 · very loud</span>
            </div>
            <button
              type="button"
              onClick={() => setStep('wheel')}
              className="w-full min-h-[46px] rounded-xl text-sm font-semibold cursor-pointer aura-btn-press"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
            >
              Open the feeling wheel
            </button>
          </div>
        )}

        {step === 'wheel' && (
          <div className="space-y-4">
            <div className="flex justify-center">
              <svg viewBox="0 0 240 240" className="w-64 h-64 select-none">
                {slices.map((s) => (
                  <g
                    key={s.family}
                    onClick={() => {
                      setSelectedFamily(s);
                      setWord('');
                      gentleVibrate(18);
                      setStep('word');
                    }}
                    className="cursor-pointer transition-opacity hover:opacity-85"
                  >
                    <path d={s.path} fill={s.color} stroke="#ffffff" strokeWidth="3" />
                    <text
                      x={s.tx}
                      y={s.ty}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      fill="#ffffff"
                      fontSize="13"
                      fontWeight="600"
                    >
                      {s.family}
                    </text>
                  </g>
                ))}
                <circle cx={cx} cy={cy} r="28" fill="#ffffff" />
                <text x={cx} y={cy} textAnchor="middle" dominantBaseline="middle" fill="#162623" fontSize="11" fontWeight="600">
                  Tap one
                </text>
              </svg>
            </div>
            <button
              type="button"
              onClick={() => setStep('rate1')}
              className="inline-flex items-center gap-1.5 text-xs cursor-pointer"
              style={{ color: 'var(--ink-muted)' }}
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back
            </button>
          </div>
        )}

        {step === 'word' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2.5">
              {EMOTION_FAMILIES[selectedFamily.family].map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => {
                    setWord(w);
                    gentleVibrate(15);
                    setStep('hint');
                  }}
                  className="min-h-[50px] rounded-2xl border px-3 text-sm font-medium cursor-pointer aura-btn-press"
                  style={{
                    backgroundColor: word === w ? selectedFamily.color : selectedFamily.soft,
                    borderColor: `${selectedFamily.color}40`,
                    color: word === w ? '#ffffff' : selectedFamily.color,
                  }}
                >
                  {w}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setStep('wheel')}
              className="inline-flex items-center gap-1.5 text-xs cursor-pointer"
              style={{ color: 'var(--ink-muted)' }}
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back to wheel
            </button>
          </div>
        )}

        {step === 'hint' && (
          <div className="space-y-4">
            <p className="text-sm" style={{ color: 'var(--ink-muted)' }}>
              Optional nudge for <strong>{word}</strong> — notice the urge without acting on it.
            </p>
            <textarea
              rows={2}
              value={stuckHint}
              onChange={(e) => setStuckHint(e.target.value)}
              placeholder="e.g., Text them back, hide under a blanket, go quiet…"
              className="w-full rounded-xl border p-3 text-sm focus:outline-none"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--ink)' }}
            />
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setStep('word')}
                className="inline-flex items-center gap-1.5 text-xs cursor-pointer"
                style={{ color: 'var(--ink-muted)' }}
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Back
              </button>
              <button
                type="button"
                onClick={() => setStep('rate2')}
                className="min-h-[44px] px-6 rounded-xl text-sm font-semibold cursor-pointer aura-btn-press"
                style={{ backgroundColor: selectedFamily.color, color: '#ffffff' }}
              >
                Next
              </button>
            </div>
          </div>
        )}

        {step === 'rate2' && (
          <div className="space-y-5 py-1">
            <p className="text-sm" style={{ color: 'var(--ink-muted)' }}>
              How strong does <strong>{word}</strong> feel now? Your first number stays hidden so you can answer honestly.
            </p>
            <div
              className="h-28 w-28 mx-auto rounded-full flex items-center justify-center transition-transform duration-200"
              style={{
                backgroundColor: selectedFamily.soft,
                color: selectedFamily.color,
                transform: `scale(${0.75 + secondRating * 0.035})`,
              }}
            >
              <span className="font-display text-4xl tabular-nums">{secondRating}</span>
            </div>
            <input
              type="range"
              min={1}
              max={10}
              value={secondRating}
              onChange={(e) => setSecondRating(Number(e.target.value))}
              className="w-full cursor-pointer"
              style={{ accentColor: selectedFamily.color }}
            />
            <button
              type="button"
              onClick={finish}
              className="w-full min-h-[46px] rounded-xl text-sm font-semibold cursor-pointer aura-btn-press"
              style={{ backgroundColor: selectedFamily.color, color: '#ffffff' }}
            >
              Attach “{word}” to entry
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
