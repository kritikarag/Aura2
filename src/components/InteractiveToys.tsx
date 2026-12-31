import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Bell, Check, CloudRain, Pencil, Plus, RotateCw, Shuffle, Sparkles, Waves } from 'lucide-react';
import type { MoodLevel } from '../types';
import { gentleVibrate, soundEngine } from '../utils/audio';

type OrbActionType = 'breathe' | 'bubbles' | 'write' | 'boop';

const MOOD_VISUALS: {
  level: MoodLevel;
  label: string;
  phrase: string;
  quips: string[];
  color: string;
  glow: string;
  soft: string;
  border: string;
  curve: string;
  shapePath: string;
  nudgeLabel: string;
  nudgeAction: OrbActionType;
}[] = [
  {
    level: 'Heavy',
    label: 'Heavy',
    phrase: 'Hard to carry right now. Go slowly.',
    quips: [
      'Hard to carry right now. Go slowly.',
      'Zero heroics required today — just soft edges.',
      'Tiny breaths count as full effort today.',
      'Even heavy clouds eventually move along.',
    ],
    color: '#d66558',
    glow: '#eb8c7f',
    soft: '#fcebe8',
    border: '#ecc3bc',
    curve: 'M 28 56 Q 42 46 56 56',
    // Melty drooping puddle silhouette
    shapePath:
      'M 14 48 C 12 24 27 14 44 14 C 62 14 76 26 75 48 C 75 62 68 74 58 75 C 52 76 50 70 43 72 C 35 75 31 79 23 76 C 14 73 15 62 14 48 Z',
    nudgeLabel: 'Take a 60s double sigh',
    nudgeAction: 'breathe',
  },
  {
    level: 'Low',
    label: 'Low',
    phrase: 'Tired, flat, or a bit weighed down.',
    quips: [
      'Tired, flat, or a bit weighed down.',
      'Battery is around 22%. Low-power mode is valid.',
      'Cozy blanket energy — take the slow lane.',
      'Not every day has to be a main-character day.',
    ],
    color: '#7b61b8',
    glow: '#a58ee0',
    soft: '#f0ebf9',
    border: '#d6c8f0',
    curve: 'M 29 52 Q 44 47 59 52',
    // Soft puffy cloud pillow silhouette
    shapePath:
      'M 22 65 C 12 65 8 56 11 47 C 13 40 19 36 25 36 C 27 25 36 18 47 18 C 58 18 67 25 69 35 C 76 36 81 42 80 51 C 79 60 72 65 62 65 Z',
    nudgeLabel: 'Pop a nagging thought',
    nudgeAction: 'bubbles',
  },
  {
    level: 'Okay',
    label: 'Okay',
    phrase: 'Steady enough to take the day as it is.',
    quips: [
      'Steady enough to take the day as it is.',
      'Solidly mid — and honestly, mid is peaceful.',
      'No alarms going off. That is underrated.',
      'Quiet cruise control. Room to drift either way.',
    ],
    color: '#4a72d4',
    glow: '#7ca0f0',
    soft: '#e8eefc',
    border: '#c6d5f6',
    curve: 'M 30 50 Q 44 50 58 50',
    // Smooth calm pebble circle
    shapePath:
      'M 44 10 C 66 10 78 24 78 44 C 78 65 64 78 44 78 C 23 78 10 64 10 44 C 10 23 24 10 44 10 Z',
    nudgeLabel: 'Boop the orb for another thought',
    nudgeAction: 'boop',
  },
  {
    level: 'Lighter',
    label: 'Lighter',
    phrase: 'A little more room to breathe today.',
    quips: [
      'A little more room to breathe today.',
      'Something shifted — even if it is just 10%.',
      'Nice breeze in your brain right now.',
      'Good energy for one small thing you actually enjoy.',
    ],
    color: '#1c7c6a',
    glow: '#46b8a2',
    soft: '#e0f2ed',
    border: '#b8dfd5',
    curve: 'M 30 47 Q 44 56 58 47',
    // Soft rounded blooming clover / squircle petal
    shapePath:
      'M 44 9 C 53 9 59 17 65 21 C 71 25 80 28 80 39 C 80 48 74 54 71 61 C 68 68 63 78 52 78 C 45 78 40 74 34 76 C 25 79 16 74 14 63 C 12 56 9 50 9 42 C 9 32 16 26 23 21 C 30 16 35 9 44 9 Z',
    nudgeLabel: 'Jot down one tiny win',
    nudgeAction: 'write',
  },
  {
    level: 'Good',
    label: 'Good',
    phrase: 'Calm, clear, or genuinely well.',
    quips: [
      'Calm, clear, or genuinely well.',
      'Sunlit vibes detected. Bottle a little of this.',
      'Today is being unexpectedly kind — enjoy it.',
      'Full bar energy. You earned a moment to grin.',
    ],
    color: '#d98a2b',
    glow: '#f2b155',
    soft: '#fdf2e2',
    border: '#edd3ad',
    curve: 'M 28 45 Q 44 61 60 45',
    // Soft puffy radiant star / sunburst
    shapePath:
      'M 44 6 C 49 6 53 17 58 20 C 64 23 76 21 79 27 C 82 33 74 42 75 49 C 76 55 82 65 76 70 C 70 75 60 69 54 72 C 48 74 44 83 38 81 C 32 79 31 69 25 66 C 19 63 8 64 6 58 C 4 52 13 44 13 37 C 13 30 8 20 14 15 C 20 10 30 17 36 14 C 40 11 40 6 44 6 Z',
    nudgeLabel: 'Save this bright moment',
    nudgeAction: 'write',
  },
];

const SPARK_ANGLES = [0, 45, 90, 135, 180, 225, 270, 315];

export function getMoodMeta(level: MoodLevel) {
  return MOOD_VISUALS.find((m) => m.level === level) ?? MOOD_VISUALS[2];
}

/* 1. Interactive Morphing Mood Orb Picker */
interface MoodOrbPickerProps {
  value: MoodLevel;
  onChange: (mood: MoodLevel) => void;
  soundOn: boolean;
  onQuickAction?: (action: 'breathe' | 'bubbles' | 'write') => void;
}

export const MoodOrbPicker: React.FC<MoodOrbPickerProps> = ({
  value,
  onChange,
  soundOn,
  onQuickAction,
}) => {
  const index = Math.max(0, MOOD_VISUALS.findIndex((m) => m.level === value));
  const current = MOOD_VISUALS[index];

  const orbRef = useRef<HTMLButtonElement | null>(null);
  const timerRef = useRef<number | null>(null);
  const [gaze, setGaze] = useState({ x: 0, y: 0 });
  const [burstKey, setBurstKey] = useState(0);
  const [booping, setBooping] = useState(false);
  const [winkState, setWinkState] = useState<'idle' | 'wink' | 'happy' | 'pop'>('idle');
  const [quipIndex, setQuipIndex] = useState(0);
  const [boopCount, setBoopCount] = useState(0);

  // Clean up any pending animation timer
  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  // Gentle cursor / pointer eye tracking across the viewport
  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      const el = orbRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = e.clientX - cx;
      const dy = e.clientY - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > 520) {
        setGaze((prev) => (prev.x === 0 && prev.y === 0 ? prev : { x: 0, y: 0 }));
        return;
      }
      const maxOffset = 4.2;
      const scale = Math.min(1, dist / 180) * maxOffset;
      const nx = dist > 0 ? (dx / dist) * scale : 0;
      const ny = dist > 0 ? (dy / dist) * scale : 0;
      setGaze({ x: nx, y: ny });
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    return () => window.removeEventListener('pointermove', handlePointerMove);
  }, []);

  // Reset quip index when mood changes so users see the primary phrase first
  useEffect(() => {
    setQuipIndex(0);
  }, [value]);

  const triggerOrbReaction = (face: 'wink' | 'happy' | 'pop') => {
    setBooping(false);
    setWinkState(face);
    setBurstKey((k) => k + 1);
    requestAnimationFrame(() => setBooping(true));
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      setBooping(false);
      setWinkState('idle');
    }, 680);
  };

  const select = (idx: number) => {
    const next = MOOD_VISUALS[idx];
    onChange(next.level);
    gentleVibrate(18);
    if (soundOn) soundEngine.playSoftNote((idx % 3) as 0 | 1 | 2);
    triggerOrbReaction(idx >= 3 ? 'happy' : idx === 2 ? 'wink' : 'pop');
  };

  const handleBoop = () => {
    const faces: ('wink' | 'happy' | 'pop')[] =
      index >= 3 ? ['happy', 'wink'] : index === 2 ? ['wink', 'pop', 'happy'] : ['pop', 'wink'];
    const face = faces[boopCount % faces.length];
    setBoopCount((c) => c + 1);
    setQuipIndex((q) => (q + 1) % current.quips.length);
    gentleVibrate(14);
    if (soundOn) soundEngine.playSoftNote(((index + boopCount) % 3) as 0 | 1 | 2);
    triggerOrbReaction(face);
  };

  const handleNudge = () => {
    if (current.nudgeAction === 'boop') {
      handleBoop();
    } else if (onQuickAction) {
      gentleVibrate(12);
      onQuickAction(current.nudgeAction);
    }
  };

  const sliderGradient =
    'linear-gradient(90deg, #d66558 0%, #7b61b8 25%, #4a72d4 50%, #1c7c6a 75%, #d98a2b 100%)';
  const showBlush = index >= 3;
  const showBrows = index === 0;
  const showSleepy = index === 1;
  const showRain = index <= 1;

  return (
    <div className="flex flex-col sm:flex-row items-center gap-6 sm:gap-8">
      {/* Playful pokeable mood orb */}
      <div className="relative h-32 w-32 shrink-0 flex items-center justify-center select-none">
        {/* Soft breathing halo */}
        <div
          aria-hidden="true"
          className="absolute inset-2 rounded-full aura-orb-halo transition-colors duration-300"
          style={{
            background: `radial-gradient(circle, ${current.glow}55 0%, ${current.soft}00 72%)`,
          }}
        />

        {/* Burst ring & sparkles on poke or mood change */}
        {burstKey > 0 && (
          <div key={burstKey} className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <span
              aria-hidden="true"
              className="absolute h-24 w-24 rounded-full aura-orb-ring"
              style={{ border: `2.5px solid ${current.color}88` }}
            />
            {SPARK_ANGLES.map((angle, i) => (
              <span
                key={angle}
                aria-hidden="true"
                className="absolute top-1/2 left-1/2 aura-orb-spark"
                style={
                  {
                    width: i % 2 === 0 ? '9px' : '6px',
                    height: i % 2 === 0 ? '9px' : '6px',
                    borderRadius: index >= 3 && i % 2 === 0 ? '2px' : '9999px',
                    backgroundColor: i % 2 === 0 ? current.glow : current.color,
                    '--ang': `${angle + (i % 2 === 0 ? 0 : 8)}deg`,
                  } as React.CSSProperties
                }
              />
            ))}
          </div>
        )}

        {/* Gentle ambient raindrop dots for Heavy / Low */}
        {showRain && (
          <div aria-hidden="true" className="pointer-events-none absolute -bottom-0.5 inset-x-6 flex justify-between">
            {[0, 0.55, 1.05].map((delay, i) => (
              <span
                key={i}
                className="h-2 w-1.5 rounded-full aura-orb-rain"
                style={{
                  backgroundColor: current.glow,
                  animationDelay: `${delay}s`,
                }}
              />
            ))}
          </div>
        )}

        {/* Interactive Morphing Character Button */}
        <button
          ref={orbRef}
          type="button"
          onClick={handleBoop}
          aria-label={`Feeling ${current.label.toLowerCase()}. Tap to poke the mood orb.`}
          title="Tap me!"
          className={`relative h-[108px] w-[108px] flex items-center justify-center cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 transition-transform duration-200 hover:scale-105 ${
            booping ? 'aura-orb-boop' : 'aura-float'
          }`}
          style={{
            filter: `drop-shadow(0 14px 20px ${current.color}55)`,
          }}
        >
          <svg viewBox="0 0 88 88" className="h-full w-full overflow-visible" aria-hidden="true">
            <defs>
              <radialGradient id={`mood-grad-${current.level}`} cx="32%" cy="28%" r="72%">
                <stop offset="0%" stopColor={current.glow} />
                <stop offset="68%" stopColor={current.color} />
                <stop offset="100%" stopColor={current.color} />
              </radialGradient>
            </defs>

            {/* Morphing silhouette: melty puddle → cloud → circle → bloom → radiant star */}
            <path
              d={current.shapePath}
              fill={`url(#mood-grad-${current.level})`}
              className="transition-all duration-300"
            />
            {/* Glossy top-left highlight */}
            <ellipse
              cx="32"
              cy="26"
              rx="10"
              ry="5"
              transform="rotate(-24 32 26)"
              fill="rgba(255,255,255,0.34)"
            />

            {/* Expressive Face with live gaze tracking & poke reactions */}
            <g
              style={{
                transform: `translate(${gaze.x}px, ${gaze.y}px)`,
                transition: 'transform 140ms cubic-bezier(0.22, 1, 0.36, 1)',
              }}
            >
              {/* Soft rosy cheeks on Lighter / Good */}
              {showBlush && (
                <>
                  <ellipse cx="25" cy="46" rx="5.5" ry="3.2" fill="rgba(255,255,255,0.36)" />
                  <ellipse cx="63" cy="46" rx="5.5" ry="3.2" fill="rgba(255,255,255,0.36)" />
                </>
              )}

              {/* Gentle worried eyebrows on Heavy */}
              {showBrows && (
                <>
                  <path d="M 26 29 Q 31 26 36 28" stroke="rgba(255,255,255,0.8)" strokeWidth="2.5" strokeLinecap="round" fill="none" />
                  <path d="M 62 29 Q 57 26 52 28" stroke="rgba(255,255,255,0.8)" strokeWidth="2.5" strokeLinecap="round" fill="none" />
                </>
              )}

              {/* Expressive Eyes with natural blink & poke reactions */}
              <g className={winkState === 'idle' ? 'aura-orb-blink' : ''}>
                {winkState === 'happy' ? (
                  <>
                    <path d="M 27 38 Q 33 31 39 38" stroke="white" strokeWidth="3.6" strokeLinecap="round" fill="none" />
                    <path d="M 49 38 Q 55 31 61 38" stroke="white" strokeWidth="3.6" strokeLinecap="round" fill="none" />
                  </>
                ) : winkState === 'wink' ? (
                  <>
                    <circle cx="33" cy="38" r="3.9" fill="white" />
                    <path d="M 50 38 Q 55 32 60 38" stroke="white" strokeWidth="3.6" strokeLinecap="round" fill="none" />
                  </>
                ) : showSleepy ? (
                  <>
                    <path d="M 28 38 Q 33 42 38 38" stroke="white" strokeWidth="3.5" strokeLinecap="round" fill="none" />
                    <path d="M 50 38 Q 55 42 60 38" stroke="white" strokeWidth="3.5" strokeLinecap="round" fill="none" />
                  </>
                ) : (
                  <>
                    <circle cx="33" cy="38" r={winkState === 'pop' ? 4.5 : 3.8} fill="white" />
                    <circle cx="55" cy="38" r={winkState === 'pop' ? 4.5 : 3.8} fill="white" />
                  </>
                )}
              </g>

              {/* Mouth morphing slightly on poke */}
              {winkState === 'pop' ? (
                <ellipse cx="44" cy="53" rx="4.2" ry="4.8" fill="white" />
              ) : (
                <path
                  d={winkState === 'happy' ? 'M 28 45 Q 44 62 60 45' : current.curve}
                  stroke="white"
                  strokeWidth="4"
                  strokeLinecap="round"
                  fill="none"
                  className="transition-all duration-300"
                />
              )}
            </g>
          </svg>
        </button>

        {/* Tiny tap-me pill hint that transitions gently to boop count */}
        <span
          aria-hidden="true"
          className="absolute -bottom-2.5 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded-full text-[10px] font-semibold whitespace-nowrap border shadow-xs transition-all duration-200"
          style={{
            backgroundColor: '#ffffff',
            borderColor: current.border,
            color: current.color,
          }}
        >
          {boopCount > 0 ? `booped ${boopCount}×` : 'tap me'}
        </span>
      </div>

      {/* Tactile slider + clickable mood buttons + playful rotating quip */}
      <div className="flex-1 w-full space-y-3.5 text-center sm:text-left">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5">
            <p className="font-display text-2xl sm:text-3xl font-normal" style={{ color: 'var(--ink)' }}>
              Feeling{' '}
              <span className="transition-colors duration-300" style={{ color: current.color }}>
                {current.label.toLowerCase()}
              </span>
            </p>
          </div>
          <p
            key={`${value}-${quipIndex}`}
            className="text-sm aura-quip-in min-h-[22px]"
            style={{ color: 'var(--ink-muted)' }}
          >
            {current.quips[quipIndex % current.quips.length]}
          </p>
        </div>

        {/* Custom rainbow-gradient tactile slider with stop ticks */}
        <div className="relative pt-1">
          <input
            type="range"
            min={0}
            max={4}
            step={1}
            value={index}
            onChange={(e) => select(Number(e.target.value))}
            className="aura-mood-slider w-full cursor-pointer"
            style={
              {
                background: sliderGradient,
                '--mood-color': current.color,
              } as React.CSSProperties
            }
            aria-label="Mood level slider"
          />
          <div className="flex justify-between px-2.5 mt-1 pointer-events-none" aria-hidden="true">
            {MOOD_VISUALS.map((m, i) => (
              <span
                key={m.level}
                className="h-1.5 w-1.5 rounded-full transition-transform duration-200"
                style={{
                  backgroundColor: i === index ? m.color : 'rgba(22, 38, 35, 0.2)',
                  transform: i === index ? 'scale(1.4)' : 'scale(1)',
                }}
              />
            ))}
          </div>
        </div>

        {/* Mood buttons + playful mood-matched action */}
        <div className="flex flex-wrap items-center justify-center sm:justify-between gap-2.5">
          <div className="flex flex-wrap justify-center sm:justify-start gap-1.5">
            {MOOD_VISUALS.map((m, i) => {
              const active = m.level === value;
              return (
                <button
                  key={m.level}
                  type="button"
                  onClick={() => select(i)}
                  className="min-h-[36px] px-3.5 rounded-xl text-xs font-semibold cursor-pointer aura-btn-press border transition-all duration-200"
                  style={{
                    backgroundColor: active ? m.color : 'rgba(255,255,255,0.85)',
                    color: active ? '#ffffff' : 'var(--ink-muted)',
                    borderColor: active ? m.color : current.border,
                    boxShadow: active ? `0 6px 14px -6px ${m.color}aa` : 'none',
                    transform: active ? 'translateY(-1px)' : 'none',
                  }}
                >
                  {m.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={handleNudge}
            className="min-h-[36px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer aura-btn-press border transition-colors"
            style={{
              backgroundColor: 'rgba(255,255,255,0.9)',
              borderColor: current.border,
              color: current.color,
            }}
          >
            {current.nudgeAction === 'boop' ? (
              <Sparkles className="h-3.5 w-3.5" />
            ) : (
              <ArrowRight className="h-3.5 w-3.5" />
            )}
            <span>{current.nudgeLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

/* 2. Interactive "Pop a Heavy Thought" Stress-Relief Bubble Widget */
interface Bubble {
  id: number;
  label: string;
  color: string;
  tint: string;
  rim: string;
  size: number;
  bobDur: number;
  popping?: boolean;
}

const BUBBLE_PALETTE = [
  { color: '#1b5e51', tint: 'rgba(64, 196, 170, 0.28)', rim: 'rgba(28, 124, 106, 0.45)' },
  { color: '#24408a', tint: 'rgba(110, 152, 245, 0.30)', rim: 'rgba(74, 114, 212, 0.48)' },
  { color: '#6e410d', tint: 'rgba(244, 182, 92, 0.30)', rim: 'rgba(217, 138, 43, 0.48)' },
  { color: '#4d3685', tint: 'rgba(164, 132, 232, 0.28)', rim: 'rgba(123, 97, 184, 0.46)' },
  { color: '#7a2920', tint: 'rgba(235, 132, 118, 0.28)', rim: 'rgba(214, 101, 88, 0.46)' },
];

const DROPLET_ANGLES = [0, 45, 90, 135, 180, 225, 270, 315];

function pickBubbleSize(label: string, seed: number): number {
  const base = label.length > 18 ? 124 : label.length > 12 ? 114 : 104;
  return base + (seed % 3) * 6;
}

export const ThoughtPopWidget: React.FC<{ soundOn: boolean }> = ({ soundOn }) => {
  const [bubbles, setBubbles] = useState<Bubble[]>([
    {
      id: 1,
      label: 'Replaying that chat',
      ...BUBBLE_PALETTE[1],
      size: 124,
      bobDur: 5.2,
    },
    {
      id: 2,
      label: 'Tense shoulders',
      ...BUBBLE_PALETTE[0],
      size: 112,
      bobDur: 4.5,
    },
    {
      id: 3,
      label: 'Tomorrow’s to-do',
      ...BUBBLE_PALETTE[2],
      size: 118,
      bobDur: 5.8,
    },
  ]);
  const [input, setInput] = useState('');
  const [poppedTotal, setPoppedTotal] = useState(0);

  const addBubble = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = input.trim();
    if (!cleaned) return;
    const tone = BUBBLE_PALETTE[(bubbles.length + poppedTotal) % BUBBLE_PALETTE.length];
    const id = Date.now();
    setBubbles((prev) => [
      ...prev,
      {
        id,
        label: cleaned.slice(0, 28),
        ...tone,
        size: pickBubbleSize(cleaned, prev.length + poppedTotal),
        bobDur: 4.2 + ((prev.length + poppedTotal) % 4) * 0.55,
      },
    ]);
    setInput('');
  };

  const popBubble = (id: number) => {
    const target = bubbles.find((b) => b.id === id);
    if (!target || target.popping) return;
    gentleVibrate(22);
    if (soundOn) soundEngine.playBubblePop();
    setBubbles((prev) => prev.map((b) => (b.id === id ? { ...b, popping: true } : b)));
    setPoppedTotal((n) => n + 1);
    setTimeout(() => {
      setBubbles((prev) => prev.filter((b) => b.id !== id));
    }, 440);
  };

  const refillPresets = () => {
    const now = Date.now();
    setBubbles([
      { id: now + 1, label: 'Overthinking', ...BUBBLE_PALETTE[3], size: 112, bobDur: 4.7 },
      { id: now + 2, label: 'Tight jaw', ...BUBBLE_PALETTE[0], size: 104, bobDur: 5.3 },
      { id: now + 3, label: 'Late-night noise', ...BUBBLE_PALETTE[4], size: 120, bobDur: 4.4 },
    ]);
  };

  return (
    <div className="aura-card p-6 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-display text-xl font-normal">Pop a nagging thought</h3>
          <p className="text-xs mt-0.5" style={{ color: 'var(--ink-muted)' }}>
            Tap a floating bubble to burst it — nothing is saved anywhere.
          </p>
        </div>
        {poppedTotal > 0 && (
          <span className="text-xs font-semibold tabular-nums whitespace-nowrap" style={{ color: 'var(--accent)' }}>
            {poppedTotal} popped
          </span>
        )}
      </div>

      {/* Airy sunlit sky container where translucent soap bubbles drift */}
      <div
        className="relative min-h-[196px] rounded-2xl p-5 flex flex-wrap items-center justify-center gap-5 sm:gap-7 overflow-hidden border"
        style={{
          background:
            'radial-gradient(circle at 20% 25%, rgba(255, 255, 255, 0.92) 0%, transparent 45%), radial-gradient(circle at 82% 78%, rgba(232, 238, 252, 0.72) 0%, transparent 50%), linear-gradient(180deg, #eef6f6 0%, #f4f7fb 100%)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        {/* Subtle decorative ambient micro-bubbles in background */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-4 left-5 h-3.5 w-3.5 rounded-full opacity-55"
          style={{
            background: 'radial-gradient(circle at 30% 30%, #ffffff 0%, rgba(180,220,235,0.35) 100%)',
            border: '1px solid rgba(255,255,255,0.8)',
          }}
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-5 right-7 h-5 w-5 rounded-full opacity-45"
          style={{
            background: 'radial-gradient(circle at 30% 30%, #ffffff 0%, rgba(200,210,245,0.35) 100%)',
            border: '1px solid rgba(255,255,255,0.85)',
          }}
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-8 right-12 h-2.5 w-2.5 rounded-full opacity-50"
          style={{
            background: 'radial-gradient(circle at 30% 30%, #ffffff 0%, rgba(190,235,220,0.4) 100%)',
          }}
        />

        {bubbles.length === 0 ? (
          <div className="text-center space-y-2 py-4">
            <p className="text-sm" style={{ color: 'var(--ink-muted)' }}>
              All clear. Add another thought below or float a few examples.
            </p>
            <button
              type="button"
              onClick={refillPresets}
              className="text-xs font-semibold underline underline-offset-4 cursor-pointer"
              style={{ color: 'var(--accent)' }}
            >
              Float a few bubbles
            </button>
          </div>
        ) : (
          bubbles.map((b, idx) => (
            <div
              key={b.id}
              className={`relative flex items-center justify-center shrink-0 ${b.popping ? '' : 'aura-bubble-bob'}`}
              style={
                {
                  width: `${b.size}px`,
                  height: `${b.size}px`,
                  '--bob-dur': `${b.bobDur}s`,
                  animationDelay: `${idx * -0.9}s`,
                } as React.CSSProperties
              }
            >
              {/* Pop ring & bursting droplets */}
              {b.popping && (
                <>
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 rounded-full aura-pop-ring"
                    style={{ border: `2px dashed ${b.rim}` }}
                  />
                  {DROPLET_ANGLES.map((angle, dIdx) => (
                    <span
                      key={angle}
                      aria-hidden="true"
                      className="pointer-events-none absolute top-1/2 left-1/2 rounded-full aura-droplet"
                      style={
                        {
                          width: dIdx % 2 === 0 ? '8px' : '5px',
                          height: dIdx % 2 === 0 ? '8px' : '5px',
                          backgroundColor: dIdx % 2 === 0 ? b.rim : '#ffffff',
                          boxShadow: `0 0 0 1px ${b.rim}`,
                          '--ang': `${angle}deg`,
                        } as React.CSSProperties
                      }
                    />
                  ))}
                </>
              )}

              {/* Translucent glossy soap bubble button */}
              <button
                type="button"
                onClick={() => popBubble(b.id)}
                disabled={b.popping}
                aria-label={`Pop bubble: ${b.label}`}
                title="Tap to pop"
                className={`aura-bubble-shell relative h-full w-full rounded-full flex items-center justify-center text-center px-3.5 cursor-pointer select-none focus-visible:outline-2 focus-visible:outline-offset-4 ${
                  b.popping ? 'aura-bubble-burst pointer-events-none' : ''
                }`}
                style={{
                  color: b.color,
                  background: `radial-gradient(circle at 32% 26%, rgba(255, 255, 255, 0.96) 0%, rgba(255, 255, 255, 0.52) 26%, ${b.tint} 66%, rgba(255, 255, 255, 0.62) 100%)`,
                  border: `1.5px solid ${b.rim}`,
                  boxShadow: `inset -8px -10px 20px ${b.tint}, inset 6px 8px 14px rgba(255, 255, 255, 0.9), 0 14px 26px -12px ${b.rim}`,
                  backdropFilter: 'blur(4px)',
                }}
              >
                {/* Top-left curved specular sheen */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-[14%] left-[18%] h-[22%] w-[34%] rounded-full -rotate-[28deg]"
                  style={{
                    background: 'linear-gradient(180deg, rgba(255,255,255,0.95) 0%, rgba(255,255,255,0.1) 100%)',
                  }}
                />
                {/* Tiny secondary sparkle dot */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-[32%] left-[14%] h-2 w-2 rounded-full bg-white/85"
                />
                {/* Subtle bottom rim reflection */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute bottom-[11%] right-[19%] h-[10%] w-[24%] rounded-full -rotate-[24deg]"
                  style={{
                    background: 'rgba(255, 255, 255, 0.65)',
                    filter: 'blur(1px)',
                  }}
                />
                <span className="relative z-10 text-xs sm:text-[13px] font-semibold leading-tight text-balance">
                  {b.label}
                </span>
              </button>
            </div>
          ))
        )}
      </div>

      <form onSubmit={addBubble} className="flex gap-2">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          maxLength={28}
          placeholder="Blow a new thought bubble to pop…"
          className="min-h-[40px] flex-1 rounded-xl border px-3 text-sm"
          style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--ink)' }}
        />
        <button
          type="submit"
          className="min-h-[40px] px-4 rounded-xl text-xs font-semibold inline-flex items-center gap-1 cursor-pointer aura-btn-press"
          style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
        >
          <Plus className="h-3.5 w-3.5" /> Add
        </button>
      </form>
    </div>
  );
};

/* 3. Compact Tactile Ambient Sound Mixer (Rain / Waves / Chime) */
export const AmbientMixer: React.FC = () => {
  const [rainOn, setRainOn] = useState(false);
  const [wavesOn, setWavesOn] = useState(false);

  const toggleRain = () => {
    if (rainOn) {
      soundEngine.stopRain();
      setRainOn(false);
    } else {
      soundEngine.startRain();
      setRainOn(true);
    }
  };

  const toggleWaves = () => {
    if (wavesOn) {
      soundEngine.stopWaves();
      setWavesOn(false);
    } else {
      soundEngine.startWaves();
      setWavesOn(true);
    }
  };

  return (
    <div className="aura-card p-5 space-y-3">
      <div>
        <h3 className="font-display text-lg font-normal">Quiet sound mixer</h3>
        <p className="text-xs" style={{ color: 'var(--ink-subtle)' }}>
          Always off until you tap. Works offline.
        </p>
      </div>
      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={toggleRain}
          className="min-h-[54px] rounded-xl border p-2 flex flex-col items-center justify-center gap-1 text-xs font-medium cursor-pointer aura-btn-press"
          style={{
            backgroundColor: rainOn ? 'var(--sky-soft)' : 'var(--bg)',
            borderColor: rainOn ? 'var(--sky)' : 'var(--border-subtle)',
            color: rainOn ? 'var(--sky-ink)' : 'var(--ink-muted)',
          }}
        >
          <CloudRain className="h-4 w-4" />
          <span>Rain</span>
        </button>
        <button
          type="button"
          onClick={toggleWaves}
          className="min-h-[54px] rounded-xl border p-2 flex flex-col items-center justify-center gap-1 text-xs font-medium cursor-pointer aura-btn-press"
          style={{
            backgroundColor: wavesOn ? 'var(--accent-soft)' : 'var(--bg)',
            borderColor: wavesOn ? 'var(--accent)' : 'var(--border-subtle)',
            color: wavesOn ? 'var(--accent)' : 'var(--ink-muted)',
          }}
        >
          <Waves className="h-4 w-4" />
          <span>Waves</span>
        </button>
        <button
          type="button"
          onClick={() => {
            soundEngine.playSoftNote((Math.floor(Math.random() * 3) as 0 | 1 | 2));
            gentleVibrate(15);
          }}
          className="min-h-[54px] rounded-xl border p-2 flex flex-col items-center justify-center gap-1 text-xs font-medium cursor-pointer aura-btn-press"
          style={{
            backgroundColor: 'var(--amber-soft)',
            borderColor: 'var(--warn-border)',
            color: 'var(--amber-ink)',
          }}
        >
          <Bell className="h-4 w-4" />
          <span>Chime</span>
        </button>
      </div>
    </div>
  );
};

/* 4. Interactive 3D Flip Card */
interface FlipCardProps {
  front: React.ReactNode;
  back: React.ReactNode;
  minHeight?: string;
}

export const FlipCard: React.FC<FlipCardProps> = ({ front, back, minHeight = 'min-h-[190px]' }) => {
  const [flipped, setFlipped] = useState(false);

  return (
    <div className={`flip-scene w-full ${minHeight}`}>
      <div
        className={`flip-inner cursor-pointer ${minHeight} ${flipped ? 'is-flipped' : ''}`}
        onClick={() => {
          setFlipped((v) => !v);
          gentleVibrate(12);
        }}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setFlipped((v) => !v);
          }
        }}
        aria-label="Flip card to reveal more"
      >
        {/* Front */}
        <div
          className={`flip-face aura-card p-5 flex flex-col justify-between ${minHeight}`}
        >
          <div className="flex-1">{front}</div>
          <div className="flex items-center gap-1.5 text-[11px] font-medium pt-3" style={{ color: 'var(--accent)' }}>
            <RotateCw className="h-3 w-3" />
            <span>Tap to flip</span>
          </div>
        </div>
        {/* Back */}
        <div
          className={`flip-face flip-back absolute inset-0 rounded-[1.5rem] border p-5 flex flex-col justify-between ${minHeight}`}
          style={{
            backgroundColor: 'var(--accent-soft)',
            borderColor: 'var(--border)',
            color: 'var(--ink)',
          }}
        >
          <div className="flex-1">{back}</div>
          <div className="flex items-center gap-1.5 text-[11px] font-medium pt-3" style={{ color: 'var(--accent)' }}>
            <RotateCw className="h-3 w-3" />
            <span>Tap to flip back</span>
          </div>
        </div>
      </div>
    </div>
  );
};

/* 5. Playful "One Tiny Thing" Daily Micro-Step Card (No streaks, zero pressure) */
const TINY_THINGS = [
  'Drink one full glass of water slowly.',
  'Drop your shoulders and unclench your jaw.',
  'Step near a window or doorway for 60 seconds.',
  'Queue up one song you genuinely love.',
  'Stretch your neck gently left and right.',
  'Send one easy message to someone you like.',
  'Put your phone face-down for 5 quiet minutes.',
  'Splash cool water over your face or wrists.',
  'Name three okay or pleasant things in this room.',
  'Eat one snack or sip tea without scrolling.',
  'Take three slow exhales longer than your inhales.',
  'Pick one thing on your list that can wait till tomorrow.',
];

const TINY_KEY = 'aura_tiny_thing_v1';

interface TinyThingState {
  date: string;
  text: string;
  done: boolean;
  index: number;
}

function getTodayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function loadTinyThing(): TinyThingState {
  const today = getTodayIso();
  const defaultIdx = new Date().getDate() % TINY_THINGS.length;
  try {
    const raw = window.localStorage.getItem(TINY_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<TinyThingState>;
      if (parsed.date === today && typeof parsed.text === 'string' && parsed.text.trim()) {
        return {
          date: today,
          text: parsed.text,
          done: Boolean(parsed.done),
          index: typeof parsed.index === 'number' ? parsed.index : defaultIdx,
        };
      }
    }
  } catch {
    // ignore storage errors
  }
  return { date: today, text: TINY_THINGS[defaultIdx], done: false, index: defaultIdx };
}

export const TinyThingCard: React.FC<{ soundOn: boolean }> = ({ soundOn }) => {
  const [item, setItem] = useState<TinyThingState>(() => loadTinyThing());
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [popKey, setPopKey] = useState(0);

  const persist = (next: TinyThingState) => {
    setItem(next);
    try {
      window.localStorage.setItem(TINY_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  };

  const toggleDone = () => {
    const nextDone = !item.done;
    persist({ ...item, done: nextDone });
    if (nextDone) {
      setPopKey((k) => k + 1);
      gentleVibrate(20);
      if (soundOn) soundEngine.playSoftNote(2);
    } else {
      gentleVibrate(10);
    }
  };

  const swapIdea = () => {
    const nextIdx = (item.index + 1) % TINY_THINGS.length;
    persist({ date: getTodayIso(), text: TINY_THINGS[nextIdx], done: false, index: nextIdx });
    setEditing(false);
    gentleVibrate(12);
    if (soundOn) soundEngine.playSoftNote(0);
  };

  const saveCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = draft.trim();
    if (!cleaned) return;
    persist({ date: getTodayIso(), text: cleaned, done: false, index: item.index });
    setDraft('');
    setEditing(false);
    gentleVibrate(12);
  };

  return (
    <section
      className="rounded-[1.5rem] border p-5 sm:p-6 space-y-3.5 transition-all duration-300 shadow-[0_6px_24px_-10px_rgba(22,38,35,0.08)]"
      style={{
        backgroundColor: item.done ? 'var(--accent-soft)' : 'var(--surface)',
        borderColor: item.done ? '#b8dfd5' : 'var(--border-subtle)',
      }}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-xs font-semibold" style={{ color: 'var(--accent)' }}>
            One tiny thing for today
          </p>
          <p className="text-[11px]" style={{ color: 'var(--ink-subtle)' }}>
            No streaks, no guilt — just one small kindness.
          </p>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => {
              setDraft(item.text);
              setEditing((v) => !v);
            }}
            aria-label="Write your own tiny thing"
            title="Write your own"
            className="h-8 w-8 rounded-lg flex items-center justify-center cursor-pointer transition-colors hover:bg-black/5"
            style={{ color: 'var(--ink-muted)' }}
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={swapIdea}
            aria-label="Swap for another idea"
            title="Swap idea"
            className="h-8 w-8 rounded-lg flex items-center justify-center cursor-pointer transition-colors hover:bg-black/5"
            style={{ color: 'var(--ink-muted)' }}
          >
            <Shuffle className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {editing ? (
        <form onSubmit={saveCustom} className="space-y-2">
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            maxLength={90}
            autoFocus
            placeholder="Something small and doable today…"
            className="w-full min-h-[40px] rounded-xl border px-3 text-sm focus:outline-none"
            style={{ backgroundColor: '#ffffff', borderColor: 'var(--border)', color: 'var(--ink)' }}
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="min-h-[34px] px-3 rounded-lg text-xs font-medium cursor-pointer"
              style={{ color: 'var(--ink-muted)' }}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!draft.trim()}
              className="min-h-[34px] px-3.5 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-40 aura-btn-press"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
            >
              Set it
            </button>
          </div>
        </form>
      ) : (
        <button
          type="button"
          onClick={toggleDone}
          className="relative w-full text-left flex items-center gap-3.5 p-3.5 rounded-2xl border cursor-pointer aura-btn-press transition-all duration-200"
          style={{
            backgroundColor: item.done ? 'rgba(255,255,255,0.75)' : 'var(--bg)',
            borderColor: item.done ? 'var(--accent)' : 'var(--border-subtle)',
          }}
        >
          <span className="relative h-8 w-8 shrink-0 flex items-center justify-center">
            {popKey > 0 && item.done && (
              <span
                key={popKey}
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 rounded-full aura-orb-ring"
                style={{ border: '2px solid var(--accent)' }}
              />
            )}
            <span
              className={`h-8 w-8 rounded-full border-2 flex items-center justify-center transition-all duration-200 ${
                item.done && popKey > 0 ? 'aura-orb-boop' : ''
              }`}
              style={{
                backgroundColor: item.done ? 'var(--accent)' : '#ffffff',
                borderColor: item.done ? 'var(--accent)' : 'var(--border)',
                color: '#ffffff',
              }}
            >
              {item.done && <Check className="h-4 w-4 stroke-[3]" />}
            </span>
          </span>
          <span className="min-w-0 flex-1">
            <span
              className={`block text-sm font-medium leading-snug transition-colors ${
                item.done ? 'line-through opacity-75' : ''
              }`}
              style={{ color: 'var(--ink)' }}
            >
              {item.text}
            </span>
            <span className="block text-[11px] mt-0.5 font-medium" style={{ color: 'var(--accent)' }}>
              {item.done ? 'Nice — that counts.' : 'Tap to tick off'}
            </span>
          </span>
        </button>
      )}
    </section>
  );
};
