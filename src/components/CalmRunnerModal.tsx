import React, { useEffect, useState } from 'react';
import { Check, Eye, EyeOff, Pause, Play, Send, Volume2, VolumeX, X } from 'lucide-react';
import { CALM_EXERCISES } from '../data/content';
import { gentleVibrate, soundEngine } from '../utils/audio';
import { CrisisBanner } from './CrisisBanner';

interface CalmRunnerModalProps {
  exerciseId: string | null;
  soundOn: boolean;
  keepScreenStill: boolean;
  onToggleSound: () => void;
  onClose: () => void;
  onCompleteCalmMoment: () => void;
  onOpenHelp: () => void;
}

const SENSES_54321 = [
  { count: 5, label: 'Things you can see', color: '#1c7c6a', soft: '#e0f2ed' },
  { count: 4, label: 'Textures you can touch', color: '#4a72d4', soft: '#e8eefc' },
  { count: 3, label: 'Sounds you can hear', color: '#7b61b8', soft: '#f0ebf9' },
  { count: 2, label: 'Scents you notice', color: '#d98a2b', soft: '#fdf2e2' },
  { count: 1, label: 'Taste or sip of water', color: '#d66558', soft: '#fcebe8' },
];

const BODY_ZONES = ['Hands', 'Shoulders', 'Face & jaw', 'Stomach', 'Legs & feet'];

interface FloatingLeaf {
  id: number;
  text: string;
  topPct: number;
}

export const CalmRunnerModal: React.FC<CalmRunnerModalProps> = ({
  exerciseId,
  soundOn,
  keepScreenStill,
  onToggleSound,
  onClose,
  onCompleteCalmMoment,
  onOpenHelp,
}) => {
  const exercise = CALM_EXERCISES.find((e) => e.id === exerciseId) ?? null;

  const [running, setRunning] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [eyesClosed, setEyesClosed] = useState(false);
  const [finished, setFinished] = useState(false);
  const [feelingAfter, setFeelingAfter] = useState<'Better' | 'About the same' | 'Worse' | null>(null);

  // 5-4-3-2-1 interactive collected taps
  const [senseCounts, setSenseCounts] = useState<number[]>([0, 0, 0, 0, 0]);

  // Butterfly hug alternating tap pads
  const [hugSide, setHugSide] = useState<'left' | 'right'>('left');
  const [hugTaps, setHugTaps] = useState(0);

  // Tense & Release interactive body zones
  const [relaxedZones, setRelaxedZones] = useState<string[]>([]);
  const [squeezingZone, setSqueezingZone] = useState<string | null>(null);

  // Leaves on a stream interactive canvas
  const [leafInput, setLeafInput] = useState('');
  const [leaves, setLeaves] = useState<FloatingLeaf[]>([]);

  // Count back by 7 interactive calm math
  const [mathCurrent, setMathCurrent] = useState(100);
  const [mathInput, setMathInput] = useState('');
  const [mathNote, setMathNote] = useState('');

  // Worry later interactive envelope
  const [worryText, setWorryText] = useState('');
  const [worryTime, setWorryTime] = useState<'This evening' | 'Tomorrow morning' | 'The weekend'>('Tomorrow morning');
  const [worrySet, setWorrySet] = useState(false);

  // Step-through index for general exercises
  const [stepIdx, setStepIdx] = useState(0);

  useEffect(() => {
    setRunning(false);
    setElapsed(0);
    setEyesClosed(false);
    setFinished(false);
    setFeelingAfter(null);
    setSenseCounts([0, 0, 0, 0, 0]);
    setHugTaps(0);
    setHugSide('left');
    setRelaxedZones([]);
    setSqueezingZone(null);
    setLeafInput('');
    setLeaves([]);
    setMathCurrent(100);
    setMathInput('');
    setMathNote('');
    setWorryText('');
    setWorrySet(false);
    setStepIdx(0);
    return () => soundEngine.stopWaves();
  }, [exerciseId]);

  useEffect(() => {
    if (!exercise || !running || finished) {
      soundEngine.stopWaves();
      return;
    }
    if (soundOn) {
      soundEngine.startWaves();
      soundEngine.playSoftNote(0);
    }
    const tick = window.setInterval(() => {
      setElapsed((prev) => {
        const next = prev + 1;
        if (next >= exercise.durationSec) {
          setRunning(false);
          setFinished(true);
          soundEngine.stopWaves();
          if (soundOn) soundEngine.playSoftNote(2);
          gentleVibrate([35, 50, 35]);
          onCompleteCalmMoment();
          return exercise.durationSec;
        }
        return next;
      });
    }, 1000);
    return () => {
      window.clearInterval(tick);
      soundEngine.stopWaves();
    };
  }, [exercise, running, finished, soundOn, onCompleteCalmMoment]);

  if (!exercise) return null;

  // Breathing pacer SVG arc calculations
  let phaseLabel = '';
  let phaseScale = 0.88;
  let phaseCountdown = 0;
  let phaseProgress = 0;
  if (exercise.pacer) {
    const cycleLen = exercise.pacer.phases.reduce((s, p) => s + p.seconds, 0);
    const inCycle = elapsed % cycleLen;
    let acc = 0;
    for (let i = 0; i < exercise.pacer.phases.length; i++) {
      const p = exercise.pacer.phases[i];
      if (inCycle < acc + p.seconds) {
        phaseLabel = p.label;
        phaseScale = p.scale;
        phaseCountdown = acc + p.seconds - inCycle;
        phaseProgress = (inCycle - acc + 1) / p.seconds;
        break;
      }
      acc += p.seconds;
    }
  }

  const radius = 86;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - phaseProgress * circumference;

  const handleFinishNow = () => {
    setRunning(false);
    setFinished(true);
    soundEngine.stopWaves();
    onCompleteCalmMoment();
  };

  const handleDropLeaf = (e: React.FormEvent) => {
    e.preventDefault();
    if (!leafInput.trim()) return;
    const newLeaf: FloatingLeaf = {
      id: Date.now(),
      text: leafInput.trim().slice(0, 32),
      topPct: 18 + Math.random() * 56,
    };
    setLeaves((prev) => [...prev, newLeaf]);
    setLeafInput('');
    if (soundOn) soundEngine.playBubblePop();
    gentleVibrate(18);
    setTimeout(() => {
      setLeaves((prev) => prev.filter((l) => l.id !== newLeaf.id));
    }, 11500);
  };

  const handleMathCheck = (e: React.FormEvent) => {
    e.preventDefault();
    const guess = Number(mathInput);
    const expected = mathCurrent - 7;
    if (guess === expected) {
      setMathCurrent(expected);
      setMathInput('');
      setMathNote(expected <= 2 ? 'Made it all the way down. Take a calm breath.' : 'Nice. Keep going gently.');
      if (soundOn) soundEngine.playSoftNote(2);
      gentleVibrate(15);
    } else {
      setMathNote(`Close — try ${expected} next. No rush at all.`);
    }
  };

  const handleZoneTap = (zone: string) => {
    if (relaxedZones.includes(zone) || squeezingZone) return;
    setSqueezingZone(zone);
    gentleVibrate(25);
    setTimeout(() => {
      setSqueezingZone(null);
      setRelaxedZones((prev) => [...prev, zone]);
      if (soundOn) soundEngine.playSoftNote(1);
    }, 2800);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={exercise.title}
    >
      <div
        className={`w-full max-w-2xl max-h-screen sm:max-h-[92vh] overflow-y-auto sm:rounded-3xl border p-6 sm:p-8 flex flex-col justify-between min-h-[75vh] sm:min-h-[540px] ${
          eyesClosed ? 'bg-[#0e1518] text-[#e5eeeb] border-[#263834]' : ''
        }`}
        style={
          eyesClosed
            ? undefined
            : { backgroundColor: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--ink)' }
        }
      >
        {/* Top bar */}
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium" style={{ color: eyesClosed ? '#8ac4b5' : 'var(--accent)' }}>
              {exercise.group} · Works offline
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-normal mt-0.5">{exercise.title}</h2>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onToggleSound}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-full border border-current/20 cursor-pointer"
              aria-label={soundOn ? 'Turn sound off' : 'Turn sound on'}
            >
              {soundOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => setEyesClosed((v) => !v)}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-full border border-current/20 cursor-pointer"
              aria-label="Toggle eyes-closed mode"
            >
              {eyesClosed ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.stopWaves();
                onClose();
              }}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-full border border-current/20 cursor-pointer"
              aria-label="Close"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        {finished ? (
          <div className="my-auto py-8 space-y-6 text-center">
            <h3 className="font-display text-3xl font-normal">How do you feel now?</h3>
            <div className="flex flex-wrap justify-center gap-3">
              {(['Better', 'About the same', 'Worse'] as const).map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setFeelingAfter(opt)}
                  className="min-h-[46px] px-6 rounded-2xl border text-sm font-semibold cursor-pointer aura-btn-press"
                  style={{
                    borderColor: feelingAfter === opt ? 'var(--accent)' : 'var(--border)',
                    backgroundColor: feelingAfter === opt ? 'var(--accent)' : 'var(--bg)',
                    color: feelingAfter === opt ? '#fff' : 'var(--ink)',
                  }}
                >
                  {opt}
                </button>
              ))}
            </div>
            {feelingAfter === 'Worse' && (
              <div className="text-left">
                <CrisisBanner onOpenHelp={() => { onClose(); onOpenHelp(); }} />
              </div>
            )}
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-6 rounded-xl border text-sm font-medium cursor-pointer"
              style={{ borderColor: 'var(--border)' }}
            >
              Back to Aura
            </button>
          </div>
        ) : exercise.pacer ? (
          /* Breathing orb with live SVG arc */
          <div className="my-auto py-8 flex flex-col items-center gap-6 text-center">
            <div className="relative h-56 w-56 flex items-center justify-center">
              <svg className="absolute inset-0 h-full w-full -rotate-90" viewBox="0 0 200 200">
                <circle cx="100" cy="100" r={radius} stroke="currentColor" strokeOpacity="0.12" strokeWidth="8" fill="none" />
                <circle
                  cx="100"
                  cy="100"
                  r={radius}
                  stroke={eyesClosed ? '#8ac4b5' : 'var(--accent)'}
                  strokeWidth="8"
                  strokeLinecap="round"
                  fill="none"
                  strokeDasharray={circumference}
                  strokeDashoffset={running ? offset : circumference}
                  className="transition-all duration-700"
                />
              </svg>
              <div
                className="h-36 w-36 rounded-full flex flex-col items-center justify-center"
                style={{
                  backgroundColor: eyesClosed ? 'rgba(138,196,181,0.18)' : 'var(--accent-soft)',
                  color: eyesClosed ? '#b8e0d6' : 'var(--accent)',
                  transform: keepScreenStill ? 'scale(1)' : `scale(${running ? phaseScale : 0.92})`,
                  transition: keepScreenStill ? 'none' : 'transform 1.2s ease-in-out',
                }}
              >
                <span className="font-display text-2xl">{running ? phaseLabel : 'Begin'}</span>
                {running && <span className="text-sm tabular-nums mt-0.5 opacity-80">{phaseCountdown}</span>}
              </div>
            </div>
            <p className="text-sm max-w-sm opacity-80">{exercise.summary}</p>
          </div>
        ) : exercise.id === '5-4-3-2-1' ? (
          /* Interactive tap-to-collect 5-4-3-2-1 */
          <div className="my-auto py-4 space-y-3.5">
            <p className="text-sm opacity-80">Tap each circle as you notice something real around you.</p>
            {SENSES_54321.map((row, idx) => (
              <div
                key={row.label}
                className="rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3"
                style={{ backgroundColor: eyesClosed ? 'rgba(255,255,255,0.06)' : row.soft }}
              >
                <span className="text-sm font-medium" style={{ color: eyesClosed ? '#e5eeeb' : row.color }}>
                  {row.count} · {row.label}
                </span>
                <div className="flex items-center gap-1.5">
                  {Array.from({ length: row.count }).map((_, c) => {
                    const done = c < senseCounts[idx];
                    return (
                      <button
                        key={c}
                        type="button"
                        onClick={() => {
                          gentleVibrate(15);
                          if (soundOn) soundEngine.playBubblePop();
                          setSenseCounts((prev) => {
                            const next = [...prev];
                            next[idx] = done ? c : c + 1;
                            return next;
                          });
                        }}
                        className="h-9 w-9 rounded-full border-2 flex items-center justify-center cursor-pointer aura-btn-press"
                        style={{
                          borderColor: row.color,
                          backgroundColor: done ? row.color : 'transparent',
                          color: '#ffffff',
                        }}
                        aria-label={`Check off ${row.label} item ${c + 1}`}
                      >
                        {done && <Check className="h-4 w-4" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        ) : exercise.id === 'butterfly-hug' ? (
          /* Interactive alternating Left/Right tap pads */
          <div className="my-auto py-6 space-y-6 text-center">
            <p className="text-sm max-w-md mx-auto opacity-80">
              Cross your arms gently on your chest, or tap left and right here at a slow, steady rhythm.
            </p>
            <div className="grid grid-cols-2 gap-4 max-w-md mx-auto">
              {(['left', 'right'] as const).map((side) => {
                const active = hugSide === side;
                return (
                  <button
                    key={side}
                    type="button"
                    onClick={() => {
                      gentleVibrate(22);
                      if (soundOn) soundEngine.playSoftNote(side === 'left' ? 0 : 1);
                      setHugSide(side === 'left' ? 'right' : 'left');
                      setHugTaps((t) => t + 1);
                    }}
                    className="h-36 rounded-3xl border-2 font-display text-2xl capitalize cursor-pointer aura-btn-press transition-all"
                    style={{
                      backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg)',
                      borderColor: active ? 'var(--accent)' : 'var(--border)',
                      color: active ? 'var(--accent)' : 'var(--ink-subtle)',
                      transform: active ? 'scale(1.03)' : 'scale(0.97)',
                    }}
                  >
                    Tap {side}
                  </button>
                );
              })}
            </div>
            <p className="text-xs tabular-nums opacity-70">{hugTaps} slow taps</p>
          </div>
        ) : exercise.id === 'tense-release' ? (
          /* Interactive squeeze & let-go body zones */
          <div className="my-auto py-6 space-y-5 text-center">
            <p className="text-sm opacity-80">
              {squeezingZone
                ? `Gently tighten your ${squeezingZone.toLowerCase()}… hold… then soften.`
                : 'Tap one body area to gently tighten for 3 seconds, then let go.'}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-md mx-auto">
              {BODY_ZONES.map((zone) => {
                const isDone = relaxedZones.includes(zone);
                const isNow = squeezingZone === zone;
                return (
                  <button
                    key={zone}
                    type="button"
                    onClick={() => handleZoneTap(zone)}
                    className="min-h-[54px] px-4 rounded-2xl border text-sm font-semibold flex items-center justify-between cursor-pointer aura-btn-press transition-all"
                    style={{
                      backgroundColor: isNow ? 'var(--amber-soft)' : isDone ? 'var(--accent-soft)' : 'var(--bg)',
                      borderColor: isNow ? 'var(--amber)' : isDone ? 'var(--accent)' : 'var(--border)',
                      color: isNow ? 'var(--amber-ink)' : isDone ? 'var(--accent)' : 'var(--ink)',
                    }}
                  >
                    <span>{zone}</span>
                    <span className="text-xs font-normal">
                      {isNow ? 'Squeeze…' : isDone ? 'Released ✓' : 'Tap'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : exercise.id === 'leaves-stream' ? (
          /* LIVE interactive floating leaves on a stream */
          <div className="my-auto py-4 space-y-4">
            <div
              className="relative h-56 rounded-3xl overflow-hidden border"
              style={{
                background: 'linear-gradient(180deg, #dff0f5 0%, #cde6ed 48%, #badbe6 100%)',
                borderColor: '#b7d4dc',
              }}
            >
              {/* Gentle water lines */}
              <div className="absolute inset-x-0 top-1/3 h-px bg-white/45" />
              <div className="absolute inset-x-0 top-2/3 h-px bg-white/35" />
              {leaves.length === 0 && (
                <div className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-[#2c5661]">
                  Type a thought below and watch it drift away on a leaf.
                </div>
              )}
              {leaves.map((leaf) => (
                <div
                  key={leaf.id}
                  className="absolute left-0 aura-leaf-drift px-5 py-2.5 rounded-tl-full rounded-br-full rounded-tr-xl rounded-bl-xl shadow-md text-xs font-semibold text-white whitespace-nowrap"
                  style={{
                    top: `${leaf.topPct}%`,
                    backgroundColor: '#2d7a5e',
                  }}
                >
                  {leaf.text}
                </div>
              ))}
            </div>
            <form onSubmit={handleDropLeaf} className="flex gap-2">
              <input
                type="text"
                value={leafInput}
                onChange={(e) => setLeafInput(e.target.value)}
                maxLength={32}
                placeholder="Write a sticky thought to float away…"
                className="min-h-[44px] flex-1 rounded-xl border px-3.5 text-sm"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--ink)' }}
              />
              <button
                type="submit"
                className="min-h-[44px] px-5 rounded-xl text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer aura-btn-press"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
              >
                <Send className="h-4 w-4" /> Float it
              </button>
            </form>
          </div>
        ) : exercise.id === 'count-back-7' ? (
          /* Playful interactive zero-pressure math focus */
          <div className="my-auto py-6 space-y-5 text-center max-w-sm mx-auto">
            <p className="text-sm opacity-80">Give a racing mind one quiet rail. No timer, no score.</p>
            <div className="rounded-3xl p-6" style={{ backgroundColor: 'var(--sky-soft)', color: 'var(--sky-ink)' }}>
              <p className="font-display text-5xl tabular-nums">{mathCurrent} − 7</p>
            </div>
            <form onSubmit={handleMathCheck} className="flex gap-2">
              <input
                type="number"
                inputMode="numeric"
                value={mathInput}
                onChange={(e) => setMathInput(e.target.value)}
                placeholder="Next number"
                className="min-h-[46px] flex-1 rounded-xl border px-4 text-center text-lg tabular-nums"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--ink)' }}
              />
              <button
                type="submit"
                className="min-h-[46px] px-5 rounded-xl text-sm font-semibold cursor-pointer aura-btn-press"
                style={{ backgroundColor: 'var(--sky)', color: '#ffffff' }}
              >
                Check
              </button>
            </form>
            {mathNote && <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>{mathNote}</p>}
          </div>
        ) : exercise.id === 'worry-later' ? (
          /* Worry later seal widget */
          <div className="my-auto py-4 space-y-4">
            {worrySet ? (
              <div className="rounded-3xl p-8 text-center space-y-2" style={{ backgroundColor: 'var(--amber-soft)', color: 'var(--amber-ink)' }}>
                <p className="font-display text-2xl">Tucked away for {worryTime.toLowerCase()}.</p>
                <p className="text-sm opacity-85">“{worryText}”</p>
                <p className="text-xs pt-2 opacity-75">You’re allowed to rest right now.</p>
              </div>
            ) : (
              <>
                <textarea
                  rows={3}
                  value={worryText}
                  onChange={(e) => setWorryText(e.target.value)}
                  placeholder="Write the worry in one short sentence…"
                  className="w-full rounded-2xl border p-4 text-sm"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--ink)' }}
                />
                <div className="flex flex-wrap gap-2">
                  {(['This evening', 'Tomorrow morning', 'The weekend'] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setWorryTime(t)}
                      className="min-h-[40px] px-4 rounded-xl border text-xs font-semibold cursor-pointer"
                      style={{
                        borderColor: worryTime === t ? 'var(--amber)' : 'var(--border)',
                        backgroundColor: worryTime === t ? 'var(--amber-soft)' : 'transparent',
                        color: worryTime === t ? 'var(--amber-ink)' : 'var(--ink-muted)',
                      }}
                    >
                      {t}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  disabled={!worryText.trim()}
                  onClick={() => {
                    setWorrySet(true);
                    gentleVibrate(20);
                    onCompleteCalmMoment();
                  }}
                  className="min-h-[46px] px-6 rounded-xl text-sm font-semibold cursor-pointer disabled:opacity-40 aura-btn-press"
                  style={{ backgroundColor: 'var(--amber)', color: '#ffffff' }}
                >
                  Seal & set aside
                </button>
              </>
            )}
          </div>
        ) : (
          /* Interactive step-by-step cards for Hand on heart, Look around, A calm place, Just watch */
          <div className="my-auto py-6 space-y-6 text-center max-w-md mx-auto">
            <div className="rounded-3xl p-8 min-h-[160px] flex items-center justify-center" style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--ink)' }}>
              <p className="font-display text-2xl leading-snug">{exercise.steps[stepIdx]}</p>
            </div>
            <div className="flex items-center justify-center gap-2">
              {exercise.steps.map((_, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setStepIdx(i)}
                  className="h-2.5 rounded-full transition-all cursor-pointer"
                  style={{
                    width: stepIdx === i ? 24 : 10,
                    backgroundColor: stepIdx === i ? 'var(--accent)' : 'var(--border)',
                  }}
                  aria-label={`Step ${i + 1}`}
                />
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                if (stepIdx < exercise.steps.length - 1) setStepIdx((i) => i + 1);
                else handleFinishNow();
              }}
              className="min-h-[44px] px-6 rounded-xl text-sm font-semibold cursor-pointer aura-btn-press"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
            >
              {stepIdx < exercise.steps.length - 1 ? 'Next prompt' : 'I’m done'}
            </button>
          </div>
        )}

        {/* Bottom bar */}
        {!finished && (
          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-current/15">
            <span className="text-xs tabular-nums opacity-70">
              {Math.max(0, exercise.durationSec - elapsed)}s · Sound {soundOn ? 'on' : 'off'}
            </span>
            <div className="flex items-center gap-2">
              {exercise.pacer && (
                <button
                  type="button"
                  onClick={() => setRunning((r) => !r)}
                  className="min-h-[42px] px-5 rounded-xl text-sm font-semibold inline-flex items-center gap-2 cursor-pointer aura-btn-press"
                  style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
                >
                  {running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                  <span>{running ? 'Pause' : elapsed > 0 ? 'Resume' : 'Start breathing'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleFinishNow}
                className="min-h-[42px] px-4 rounded-xl border border-current/20 text-sm cursor-pointer"
              >
                Finish
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
