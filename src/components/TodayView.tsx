import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Mic, MicOff, Plus, Sparkles, Wind, X } from 'lucide-react';
import { BODY_SYMPTOMS, JOURNAL_PROMPTS, LEARN_READS } from '../data/content';
import type { AuraState, MoodLevel } from '../types';
import { gentleVibrate } from '../utils/audio';
import { detectCrisisText } from '../utils/safety';
import { countCalmMomentsThisWeek, formatShortDate } from '../utils/storage';
import { CrisisBanner } from './CrisisBanner';
import { AmbientMixer, FlipCard, getMoodMeta, MoodOrbPicker, ThoughtPopWidget, TinyThingCard } from './InteractiveToys';

interface TodayViewProps {
  state: AuraState;
  currentMood: MoodLevel;
  onSelectMood: (mood: MoodLevel) => void;
  onQuickSaveEntry: (text: string, mood: MoodLevel, spoken: boolean, title?: string) => void;
  onStartCalm: (exerciseId: string) => void;
  onOpenPausePlan: () => void;
  onLogBodySymptom: (symptom: string) => void;
  onDismissReminder: (id: string) => void;
  onOpenSettings: () => void;
  onOpenHelp: () => void;
  onOpenAllTools: () => void;
  onNavigateTab: (tab: 'journal' | 'therapy' | 'learn') => void;
}

const SETTLE_QUICK = [
  { id: 'long-exhale', label: 'Long breaths', color: '#1c7c6a', soft: '#e0f2ed' },
  { id: 'double-sigh', label: 'Double sigh', color: '#4a72d4', soft: '#e8eefc' },
  { id: 'leaves-stream', label: 'Float a thought', color: '#7b61b8', soft: '#f0ebf9' },
  { id: 'butterfly-hug', label: 'Butterfly tap', color: '#d98a2b', soft: '#fdf2e2' },
];

export const TodayView: React.FC<TodayViewProps> = ({
  state,
  currentMood,
  onSelectMood,
  onQuickSaveEntry,
  onStartCalm,
  onOpenPausePlan,
  onLogBodySymptom,
  onDismissReminder,
  onOpenSettings,
  onOpenHelp,
  onOpenAllTools,
  onNavigateTab,
}) => {
  const [text, setText] = useState('');
  const [spoken, setSpoken] = useState(false);
  const [listening, setListening] = useState(false);
  const [dissolving, setDissolving] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');
  const [listenSeconds, setListenSeconds] = useState(0);
  const [tidyLoading, setTidyLoading] = useState(false);
  const [tidyError, setTidyError] = useState('');
  const [draftMeta, setDraftMeta] = useState<{ title: string; summary: string; original: string } | null>(null);
  const [customBody, setCustomBody] = useState('');
  const [bodyNotice, setBodyNotice] = useState('');
  const recognitionRef = useRef<{ stop: () => void } | null>(null);
  const bubblesSectionRef = useRef<HTMLDivElement | null>(null);
  const writeTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  // Live calm timer while dictating
  useEffect(() => {
    if (!listening) {
      setListenSeconds(0);
      return;
    }
    const id = window.setInterval(() => setListenSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [listening]);

  const formatTimer = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const rem = sec % 60;
    return `${mins}:${rem.toString().padStart(2, '0')}`;
  };

  const moodMeta = getMoodMeta(currentMood);
  const dayIndex = new Date().getDate();
  const promptOfDay = JOURNAL_PROMPTS[dayIndex % JOURNAL_PROMPTS.length];
  const todayCard = LEARN_READS[dayIndex % LEARN_READS.length];
  const calmCount = countCalmMomentsThisWeek(state.prefs.calmMoments);

  const handleOrbQuickAction = (action: 'breathe' | 'bubbles' | 'write') => {
    if (action === 'breathe') {
      onStartCalm('double-sigh');
    } else if (action === 'bubbles') {
      bubblesSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } else {
      writeTextareaRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      window.setTimeout(() => writeTextareaRef.current?.focus(), 320);
    }
  };

  const lookingBack = useMemo(() => {
    const older = state.entries.filter((e) => {
      const ageDays = (Date.now() - new Date(e.createdAt).getTime()) / (1000 * 60 * 60 * 24);
      return ageDays >= 2;
    });
    return older[0] ?? state.entries[state.entries.length - 1] ?? null;
  }, [state.entries]);

  const hasCrisis = detectCrisisText(text);
  const todayStr = new Date().toISOString().slice(0, 10);
  const todayBody = state.bodyLogs.find((b) => b.date === todayStr)?.symptoms ?? [];
  const customTodayBody = todayBody.filter((s) => !BODY_SYMPTOMS.includes(s));

  const handleAddCustomBody = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = customBody.trim().replace(/\s+/g, ' ');
    if (!cleaned) return;
    const alreadyLogged = todayBody.some((s) => s.toLowerCase() === cleaned.toLowerCase());
    if (alreadyLogged) {
      setCustomBody('');
      setBodyNotice(`“${cleaned}” is already in today’s body notes.`);
      setTimeout(() => setBodyNotice(''), 3000);
      return;
    }
    const matchedPreset = BODY_SYMPTOMS.find((s) => s.toLowerCase() === cleaned.toLowerCase());
    gentleVibrate(12);
    onLogBodySymptom(matchedPreset ?? cleaned);
    setCustomBody('');
    setBodyNotice('Added to today’s body notes and reflected in Journal.');
    setTimeout(() => setBodyNotice(''), 3500);
  };

  const toggleVoice = () => {
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => any; webkitSpeechRecognition?: new () => any })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => any }).webkitSpeechRecognition;
    if (!SpeechRec) {
      setSavedNotice('Voice typing is not supported in this browser. You can type here instead.');
      return;
    }
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }
    const rec = new SpeechRec();
    rec.lang = 'en-IN';
    rec.continuous = true;
    rec.interimResults = false;
    rec.onresult = (event: any) => {
      let chunk = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        chunk += event.results[i][0].transcript + ' ';
      }
      setText((prev) => (prev ? `${prev.trim()} ${chunk.trim()}` : chunk.trim()));
      setSpoken(true);
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    rec.start();
    setListening(true);
  };

  const handleTidyWithAura = async () => {
    if (!text.trim() || tidyLoading) return;
    setTidyLoading(true);
    setTidyError('');
    const originalText = text.trim();
    try {
      const resp = await fetch('/api/tidy-entry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: originalText }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data?.error || 'Could not write this up right now.');
      }
      setDraftMeta({
        title: data.title,
        summary: data.summary,
        original: originalText,
      });
      if (typeof data.cleanedText === 'string' && data.cleanedText.trim()) {
        setText(data.cleanedText.trim());
      }
      gentleVibrate(14);
    } catch (err) {
      setTidyError(err instanceof Error ? err.message : 'Could not write this up right now.');
    } finally {
      setTidyLoading(false);
    }
  };

  const handleSave = () => {
    if (!text.trim()) return;
    onQuickSaveEntry(text.trim(), currentMood, spoken, draftMeta?.title);
    gentleVibrate(20);
    setText('');
    setSpoken(false);
    setDraftMeta(null);
    setTidyError('');
    setSavedNotice('Saved safely in your Journal.');
    setTimeout(() => setSavedNotice(''), 3500);
  };

  const handleLetItGo = () => {
    if (!text.trim()) return;
    setDissolving(true);
    gentleVibrate(15);
    setTimeout(() => {
      setText('');
      setSpoken(false);
      setDraftMeta(null);
      setTidyError('');
      setDissolving(false);
      setSavedNotice('Dissolved. Nothing was saved.');
      setTimeout(() => setSavedNotice(''), 3000);
    }, 620);
  };

  const reminders = [
    { id: 'backup', title: 'Save a private backup', desc: 'Keep a locked copy on your phone.', action: onOpenSettings, cta: 'Backup' },
  ].filter((r) => !state.prefs.dismissedReminders.includes(r.id));

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-7">
      {/* Playful interactive Mood Orb Hero */}
      <section
        className="rounded-[1.5rem] border p-6 sm:p-8 space-y-3 transition-all duration-500 shadow-[0_10px_30px_-14px_rgba(22,38,35,0.12)]"
        style={{
          background: `radial-gradient(circle at 14% 18%, #ffffff 0%, ${moodMeta.soft} 58%, #ffffff 115%)`,
          borderColor: moodMeta.border,
        }}
      >
        <p className="text-xs font-semibold transition-colors duration-300" style={{ color: moodMeta.color }}>
          How are you, really?
        </p>
        <MoodOrbPicker
          value={currentMood}
          onChange={onSelectMood}
          soundOn={state.prefs.soundOn}
          onQuickAction={handleOrbQuickAction}
        />
      </section>

      {/* Main interactive 2-column grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left column (7 cols) */}
        <div className="lg:col-span-7 space-y-6">
          {/* Quick interactive calm buttons */}
          <section className="aura-card p-6 space-y-4">
            <div className="flex items-baseline justify-between gap-4">
              <div>
                <h2 className="font-display text-xl font-normal">Quick resets</h2>
                <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                  One-minute tools to settle your body first
                  {calmCount > 0 ? ` · ${calmCount} this week` : ''}.
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenAllTools}
                className="text-xs font-semibold underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
                style={{ color: 'var(--accent)' }}
              >
                All 13 tools
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {SETTLE_QUICK.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onStartCalm(item.id)}
                  className="min-h-[68px] p-3 rounded-2xl border text-left flex flex-col justify-between cursor-pointer aura-btn-press"
                  style={{
                    backgroundColor: item.soft,
                    borderColor: `${item.color}30`,
                    color: item.color,
                  }}
                >
                  <Wind className="h-4 w-4" />
                  <span className="text-xs font-semibold leading-tight">{item.label}</span>
                </button>
              ))}
            </div>
          </section>

          {/* Interactive Thought Pop Bubble Toy */}
          <div ref={bubblesSectionRef}>
            <ThoughtPopWidget soundOn={state.prefs.soundOn} />
          </div>

          {/* Write or talk — voice-first note with optional Aura write-up */}
          <section className="aura-card p-6 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="space-y-1">
                <h2 className="font-display text-xl font-normal">Tell Aura about today</h2>
                <p className="text-sm" style={{ color: 'var(--ink-muted)' }}>
                  {promptOfDay}
                </p>
              </div>
              {listening && (
                <span
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold tabular-nums"
                  style={{ backgroundColor: 'var(--coral-soft)', color: 'var(--coral-ink)' }}
                >
                  <span className="h-2 w-2 rounded-full animate-pulse" style={{ backgroundColor: 'var(--coral)' }} />
                  Listening · {formatTimer(listenSeconds)}
                </span>
              )}
            </div>

            {draftMeta && (
              <div
                className="rounded-2xl border p-3.5 space-y-1"
                style={{ backgroundColor: 'var(--accent-soft)', borderColor: '#b8dfd5' }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold" style={{ color: 'var(--accent)' }}>
                      Written up · edit anything below
                    </p>
                    <p className="font-display text-lg font-normal leading-snug" style={{ color: 'var(--ink)' }}>
                      {draftMeta.title}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setText(draftMeta.original);
                      setDraftMeta(null);
                    }}
                    className="text-[11px] font-semibold underline underline-offset-2 shrink-0 cursor-pointer"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    Use original
                  </button>
                </div>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-muted)' }}>
                  {draftMeta.summary}
                </p>
              </div>
            )}

            <textarea
              ref={writeTextareaRef}
              rows={4}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="A minute is plenty — talk like you're leaving a friend a voice note, or type one honest sentence."
              className={`w-full rounded-2xl border p-4 text-sm sm:text-base leading-relaxed focus:outline-none resize-y ${
                dissolving ? 'aura-dissolve' : ''
              }`}
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--ink)' }}
            />

            {hasCrisis && <CrisisBanner onOpenHelp={onOpenHelp} />}
            {tidyError && (
              <p className="text-xs font-medium" style={{ color: 'var(--coral-ink)' }}>
                {tidyError}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={toggleVoice}
                  className="min-h-[42px] px-4 rounded-xl border text-sm font-medium inline-flex items-center gap-2 cursor-pointer aura-btn-press"
                  style={{
                    borderColor: listening ? 'var(--coral)' : 'var(--border)',
                    backgroundColor: listening ? 'var(--coral-soft)' : 'transparent',
                    color: listening ? 'var(--coral-ink)' : 'var(--ink)',
                  }}
                >
                  {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                  <span>{listening ? 'Stop talking' : 'Start talking'}</span>
                </button>
                {text.trim() && (
                  <button
                    type="button"
                    onClick={handleTidyWithAura}
                    disabled={tidyLoading}
                    className="min-h-[42px] px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 aura-btn-press"
                    style={{
                      borderColor: 'var(--accent)',
                      backgroundColor: 'var(--accent-soft)',
                      color: 'var(--accent)',
                    }}
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>{tidyLoading ? 'Writing it up…' : draftMeta ? 'Write up again' : 'Write it up'}</span>
                  </button>
                )}
                {text.trim() && (
                  <button
                    type="button"
                    onClick={handleLetItGo}
                    className="min-h-[42px] px-2.5 text-sm font-medium cursor-pointer"
                    style={{ color: 'var(--coral)' }}
                  >
                    Let it go
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onNavigateTab('journal')}
                  className="min-h-[42px] px-4 rounded-xl border text-sm cursor-pointer"
                  style={{ borderColor: 'var(--border)', color: 'var(--ink-muted)' }}
                >
                  Open journal
                </button>
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={!text.trim()}
                  className="min-h-[42px] px-5 rounded-xl text-sm font-semibold cursor-pointer disabled:opacity-40 aura-btn-press"
                  style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
                >
                  Save to journal
                </button>
              </div>
            </div>

            {savedNotice && (
              <p className="text-xs font-medium" style={{ color: 'var(--accent)' }}>
                {savedNotice}
              </p>
            )}
          </section>
        </div>

        {/* Right column (5 cols) */}
        <div className="lg:col-span-5 space-y-6">
          {/* Playful daily micro-step — replaces the confusing 3 calm moments card */}
          <TinyThingCard soundOn={state.prefs.soundOn} />

          {/* Separate Pause Plan card for any habit or urge */}
          <button
            type="button"
            onClick={onOpenPausePlan}
            className="w-full aura-card-interactive p-5 text-left flex items-center justify-between gap-4 cursor-pointer"
            style={{ backgroundColor: 'var(--coral-soft)', borderColor: '#ecc3bc', color: 'var(--coral-ink)' }}
          >
            <div className="space-y-0.5 min-w-0">
              <p className="font-display text-lg font-normal">My pause plan</p>
              <p className="text-xs opacity-85 truncate">
                For habits or urges you want to change · {state.pausePlan.habitLabel?.trim() || 'Set yours up'}
              </p>
            </div>
            <ArrowRight className="h-4 w-4 shrink-0" />
          </button>

          {/* Interactive 3-channel Ambient Sound Mixer */}
          <AmbientMixer />

          {/* Interactive 3D Flip Card: Today's Research Card */}
          <FlipCard
            front={
              <div className="space-y-2">
                <p className="text-xs font-medium" style={{ color: 'var(--sky)' }}>
                  Today’s flip card · {todayCard.topic}
                </p>
                <h3 className="font-display text-xl font-normal leading-snug">{todayCard.title}</h3>
                <p className="text-xs" style={{ color: 'var(--ink-subtle)' }}>
                  {todayCard.evidence}
                </p>
              </div>
            }
            back={
              <div className="space-y-3">
                <p className="text-sm leading-relaxed" style={{ color: 'var(--ink)' }}>
                  {todayCard.summary}
                </p>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onNavigateTab('learn');
                  }}
                  className="text-xs font-semibold underline underline-offset-4 cursor-pointer"
                  style={{ color: 'var(--accent)' }}
                >
                  Explore more in Learn
                </button>
              </div>
            }
          />

          {/* Quick Body Check-in */}
          <section className="aura-card p-5 space-y-3">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="font-display text-lg font-normal">Quick body note</h3>
              <button
                type="button"
                onClick={() => onNavigateTab('therapy')}
                className="text-xs underline underline-offset-4 cursor-pointer"
                style={{ color: 'var(--ink-muted)' }}
              >
                14-day view
              </button>
            </div>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-subtle)' }}>
              Hard times show up differently in every body. Anything noted here is reflected in your Journal.
            </p>
            <div className="flex flex-wrap gap-1.5">
              {BODY_SYMPTOMS.map((sym) => {
                const active = todayBody.includes(sym);
                return (
                  <button
                    key={sym}
                    type="button"
                    onClick={() => {
                      gentleVibrate(12);
                      onLogBodySymptom(sym);
                    }}
                    className="min-h-[36px] px-3 rounded-xl border text-xs font-medium cursor-pointer aura-btn-press"
                    style={{
                      borderColor: active ? 'var(--amber)' : 'var(--border)',
                      backgroundColor: active ? 'var(--amber-soft)' : 'var(--bg)',
                      color: active ? 'var(--amber-ink)' : 'var(--ink-muted)',
                    }}
                  >
                    {sym}
                  </button>
                );
              })}
              {customTodayBody.map((sym) => (
                <button
                  key={sym}
                  type="button"
                  onClick={() => {
                    gentleVibrate(12);
                    onLogBodySymptom(sym);
                  }}
                  aria-label={`Remove ${sym} from today's body notes`}
                  className="min-h-[36px] px-3 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer aura-btn-press"
                  style={{
                    borderColor: 'var(--amber)',
                    backgroundColor: 'var(--amber-soft)',
                    color: 'var(--amber-ink)',
                  }}
                >
                  <span>{sym}</span>
                  <X className="h-3 w-3 opacity-75" />
                </button>
              ))}
            </div>
            <form onSubmit={handleAddCustomBody} className="flex gap-2 pt-0.5">
              <input
                type="text"
                value={customBody}
                onChange={(e) => setCustomBody(e.target.value)}
                maxLength={60}
                placeholder="Something else (e.g. tight chest, jaw clenching)…"
                aria-label="Add a custom physical symptom"
                className="min-h-[38px] flex-1 min-w-0 rounded-xl border px-3 text-xs focus:outline-none"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--ink)' }}
              />
              <button
                type="submit"
                disabled={!customBody.trim()}
                className="min-h-[38px] px-3.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1 cursor-pointer disabled:opacity-40 aura-btn-press shrink-0"
                style={{
                  borderColor: 'var(--amber)',
                  backgroundColor: customBody.trim() ? 'var(--amber-soft)' : 'transparent',
                  color: 'var(--amber-ink)',
                }}
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add</span>
              </button>
            </form>
            {bodyNotice && (
              <p className="text-xs font-medium" style={{ color: 'var(--amber-ink)' }}>
                {bodyNotice}
              </p>
            )}
          </section>

          {/* Looking back */}
          {lookingBack && (
            <section className="aura-card p-5 space-y-1.5">
              <p className="text-xs" style={{ color: 'var(--ink-subtle)' }}>
                Looking back · {formatShortDate(lookingBack.createdAt)} · {lookingBack.mood}
              </p>
              <p className="text-sm leading-relaxed line-clamp-2" style={{ color: 'var(--ink-muted)' }}>
                “{lookingBack.text}”
              </p>
            </section>
          )}

          {reminders.map((r) => (
            <div key={r.id} className="aura-card-muted px-4 py-3 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-medium truncate">{r.title}</p>
                <p className="text-xs truncate" style={{ color: 'var(--ink-subtle)' }}>{r.desc}</p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={r.action}
                  className="min-h-[36px] px-3 rounded-lg text-xs font-medium border cursor-pointer"
                  style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}
                >
                  {r.cta}
                </button>
                <button
                  type="button"
                  onClick={() => onDismissReminder(r.id)}
                  className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg cursor-pointer"
                  aria-label="Dismiss reminder"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
