import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Edit3,
  HeartHandshake,
  MessageSquare,
  Mic,
  MicOff,
  Minus,
  Search,
  Share2,
  Shuffle,
  Trash2,
  TrendingDown,
  TrendingUp,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { JOURNAL_PROMPTS, MOODS } from '../data/content';
import type { AuraReflection, AuraState, JournalEntry, MoodLevel, NameItRecord } from '../types';
import { speakText, stopSpeaking } from '../utils/audio';
import { detectCrisisText, detectPossibleNames, matchLocalReading } from '../utils/safety';
import { formatDateTime, formatShortDate } from '../utils/storage';
import { CrisisBanner } from './CrisisBanner';
import { getMoodMeta } from './InteractiveToys';
import { NameItModal } from './NameItModal';

const MOOD_SCORE: Record<MoodLevel, number> = {
  Heavy: 1,
  Low: 2,
  Okay: 3,
  Lighter: 4,
  Good: 5,
};

interface JournalViewProps {
  state: AuraState;
  currentMood: MoodLevel;
  initialPrompt?: string | null;
  onConsumeInitialPrompt?: () => void;
  onAddEntry: (entry: Omit<JournalEntry, 'id' | 'createdAt'>) => void;
  onUpdateEntry: (id: string, patch: Partial<JournalEntry>, clearReflection?: boolean) => void;
  onDeleteEntry: (id: string) => void;
  onToggleTellTherapist: (entry: JournalEntry) => void;
  onOpenPausePlan: () => void;
  onOpenHelp: () => void;
  onOpenLearn: () => void;
}

export const JournalView: React.FC<JournalViewProps> = ({
  state,
  currentMood,
  initialPrompt,
  onConsumeInitialPrompt,
  onAddEntry,
  onUpdateEntry,
  onDeleteEntry,
  onToggleTellTherapist,
  onOpenPausePlan,
  onOpenHelp,
  onOpenLearn,
}) => {
  const [mode, setMode] = useState<'entries' | 'ask'>('entries');
  const [filter, setFilter] = useState<'all' | 'since_session' | 'therapy'>('all');

  // Composer state
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const [mood, setMood] = useState<MoodLevel>(currentMood);
  const [spoken, setSpoken] = useState(false);
  const [aboutTherapy, setAboutTherapy] = useState(false);
  const [includeBodyNotes, setIncludeBodyNotes] = useState(true);
  const [promptIdx, setPromptIdx] = useState<number | null>(null);
  const [nameItRecord, setNameItRecord] = useState<NameItRecord | undefined>(undefined);
  const [nameItOpen, setNameItOpen] = useState(false);
  const [listening, setListening] = useState(false);
  const [dissolving, setDissolving] = useState(false);
  const [notice, setNotice] = useState('');
  const recRef = useRef<{ stop: () => void } | null>(null);
  const composerRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (!initialPrompt) return;
    setMode('entries');
    setTitle(initialPrompt);
    setTimeout(() => composerRef.current?.focus(), 60);
    onConsumeInitialPrompt?.();
  }, [initialPrompt, onConsumeInitialPrompt]);

  // Edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');

  // Reflection loading/error state per entry
  const [reflectingId, setReflectingId] = useState<string | null>(null);
  const [reflectError, setReflectError] = useState<{ id: string; msg: string } | null>(null);
  const [speakingId, setSpeakingId] = useState<string | null>(null);

  // Share warning modal
  const [shareWarningEntry, setShareWarningEntry] = useState<JournalEntry | null>(null);

  // Ask your days state
  const [askQuery, setAskQuery] = useState('');
  const [askLoading, setAskLoading] = useState(false);
  const [askError, setAskError] = useState('');
  const [askResult, setAskResult] = useState<{ answer: string; matchedEntryIds: string[] } | null>(null);

  const hasCrisis = detectCrisisText(text);
  const todayStr = new Date().toISOString().slice(0, 10);
  const todayBody = state.bodyLogs.find((b) => b.date === todayStr)?.symptoms ?? [];

  const filteredEntries = useMemo(() => {
    const lastSessionMs = state.therapy.lastSessionDate
      ? new Date(state.therapy.lastSessionDate).getTime()
      : 0;
    return state.entries.filter((e) => {
      if (filter === 'therapy') return Boolean(e.aboutTherapy);
      if (filter === 'since_session') return new Date(e.createdAt).getTime() >= lastSessionMs;
      return true;
    });
  }, [state.entries, state.therapy.lastSessionDate, filter]);

  const weekDays = useMemo(() => {
    const out: { label: string; dateStr: string; mood?: MoodLevel }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().slice(0, 10);
      const match = state.entries.find((e) => e.createdAt.slice(0, 10) === dateStr);
      out.push({
        label: d.toLocaleDateString('en-IN', { weekday: 'short' }),
        dateStr,
        mood: match?.mood,
      });
    }
    return out;
  }, [state.entries]);

  const progression = useMemo(() => {
    const sorted = [...filteredEntries].sort(
      (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
    );
    const points = sorted.slice(-14).map((e) => ({
      id: e.id,
      date: formatShortDate(e.createdAt),
      mood: e.mood,
      score: MOOD_SCORE[e.mood],
      color: getMoodMeta(e.mood).color,
    }));

    let direction: 'better' | 'worse' | 'steady' | 'need_more' = 'need_more';
    let headline = 'Add a couple of entries to see how things shift';
    let detail = 'Your mood trend updates privately on this device as you write.';
    if (sorted.length >= 2) {
      const split = Math.max(1, Math.floor(sorted.length / 2));
      const earlier = sorted.slice(0, split);
      const recent = sorted.slice(sorted.length - Math.min(4, Math.max(1, sorted.length - split)));
      const avgEarlier = earlier.reduce((s, e) => s + MOOD_SCORE[e.mood], 0) / earlier.length;
      const avgRecent = recent.reduce((s, e) => s + MOOD_SCORE[e.mood], 0) / recent.length;
      const diff = avgRecent - avgEarlier;
      if (diff >= 0.45) {
        direction = 'better';
        headline = 'Getting lighter';
        detail = 'Your recent entries lean lighter than your earlier ones.';
      } else if (diff <= -0.45) {
        direction = 'worse';
        headline = 'Feeling heavier lately';
        detail = 'Recent entries look heavier than before. Take it gently — Help now is always here.';
      } else {
        direction = 'steady';
        headline = 'Steady for now';
        detail = 'Your mood has stayed fairly even across these entries.';
      }
    }

    // Optional Name-it average softening
    const named = sorted.filter(
      (e) => e.nameIt && typeof e.nameIt.firstRating === 'number' && typeof e.nameIt.secondRating === 'number',
    );
    const nameItShift =
      named.length > 0
        ? {
            from: (named.reduce((s, e) => s + (e.nameIt?.firstRating ?? 0), 0) / named.length).toFixed(1),
            to: (named.reduce((s, e) => s + (e.nameIt?.secondRating ?? 0), 0) / named.length).toFixed(1),
          }
        : null;

    // Optional recurring body symptom
    const bodyCounts = new Map<string, number>();
    for (const e of sorted) {
      for (const s of e.bodySymptoms ?? []) {
        const key = s.trim();
        if (key) bodyCounts.set(key, (bodyCounts.get(key) ?? 0) + 1);
      }
    }
    const topBody = Array.from(bodyCounts.entries()).sort((a, b) => b[1] - a[1])[0] ?? null;

    // Optional PHQ-9 / GAD-7 check-in trend (lower score = lighter)
    const getCheckInDelta = (type: 'PHQ-9' | 'GAD-7') => {
      const list = state.checkIns
        .filter((c) => c.type === type)
        .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
      if (list.length === 0) return null;
      const latest = list[list.length - 1];
      const prev = list.length >= 2 ? list[list.length - 2] : null;
      return { type, latest: latest.score, prev: prev?.score, range: latest.range };
    };
    const checkInTrends = [getCheckInDelta('PHQ-9'), getCheckInDelta('GAD-7')].filter(Boolean) as {
      type: 'PHQ-9' | 'GAD-7';
      latest: number;
      prev?: number;
      range: string;
    }[];

    return { points, direction, headline, detail, nameItShift, topBody, checkInTrends };
  }, [filteredEntries, state.checkIns]);

  const toggleVoice = () => {
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => any; webkitSpeechRecognition?: new () => any })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => any }).webkitSpeechRecognition;
    if (!SpeechRec) {
      setNotice('Voice typing is not supported in this browser.');
      return;
    }
    if (listening && recRef.current) {
      recRef.current.stop();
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
    recRef.current = rec;
    rec.start();
    setListening(true);
  };

  const handleSaveEntry = () => {
    if (!text.trim()) return;
    onAddEntry({
      title: title.trim() || undefined,
      text: text.trim(),
      mood,
      spoken,
      aboutTherapy,
      nameIt: nameItRecord,
      bodySymptoms: includeBodyNotes && todayBody.length > 0 ? [...todayBody] : undefined,
    });
    setTitle('');
    setText('');
    setSpoken(false);
    setAboutTherapy(false);
    setNameItRecord(undefined);
    setPromptIdx(null);
    setNotice('Saved to your journal on this device. Tap “Reflect with Aura” whenever you want a response.');
    setTimeout(() => setNotice(''), 4500);
  };

  const handleWriteAboutBody = () => {
    if (todayBody.length === 0) return;
    const starter = `In my body today I noticed: ${todayBody.join(', ')}. `;
    setText((prev) => (prev.trim() ? prev : starter));
    setIncludeBodyNotes(true);
    setTimeout(() => {
      composerRef.current?.focus();
    }, 50);
  };

  const handleLetItGo = () => {
    if (!text.trim()) return;
    setDissolving(true);
    setTimeout(() => {
      setTitle('');
      setText('');
      setSpoken(false);
      setNameItRecord(undefined);
      setDissolving(false);
      setNotice('Dissolved. Nothing was saved.');
      setTimeout(() => setNotice(''), 3000);
    }, 620);
  };

  const handleReflect = async (entry: JournalEntry) => {
    setReflectingId(entry.id);
    setReflectError(null);
    try {
      const recentSnippets = state.entries
        .filter((e) => e.id !== entry.id)
        .slice(0, 3)
        .map((e) => e.text.slice(0, 180));

      const res = await fetch('/api/reflect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          entryText: entry.text,
          mood: entry.mood,
          recentSnippets,
          userContext: state.prefs.contextNote,
          bodySymptoms: entry.bodySymptoms && entry.bodySymptoms.length > 0 ? entry.bodySymptoms : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not reach Aura right now.');
      }
      const reflection: AuraReflection = {
        hearing: data.hearing,
        anotherWay: data.anotherWay,
        notice: data.notice,
        smallStep: data.smallStep,
        pauseSuggested: Boolean(data.pauseSuggested),
        createdAt: new Date().toISOString(),
      };
      onUpdateEntry(entry.id, { reflection });
    } catch (err) {
      setReflectError({
        id: entry.id,
        msg: err instanceof Error ? err.message : 'Could not generate a reflection right now.',
      });
    } finally {
      setReflectingId(null);
    }
  };

  const handleReadAloud = (entry: JournalEntry) => {
    if (!entry.reflection) return;
    if (speakingId === entry.id) {
      stopSpeaking();
      setSpeakingId(null);
      return;
    }
    const r = entry.reflection;
    const script = [
      `What I'm hearing: ${r.hearing}`,
      `Another way to look at it: ${r.anotherWay}`,
      r.notice ? `Something to gently notice: ${r.notice}` : '',
      `One small step: ${r.smallStep}`,
    ]
      .filter(Boolean)
      .join(' ');
    const ok = speakText(script, () => setSpeakingId(null));
    if (ok) setSpeakingId(entry.id);
  };

  const doShare = async (entry: JournalEntry) => {
    const shareText = `${entry.title ? entry.title + '\n' : ''}${formatShortDate(entry.createdAt)} · ${entry.mood}\n\n${entry.text}`;
    if (navigator.share) {
      try {
        await navigator.share({ text: shareText });
        return;
      } catch {
        // Fallback to copy
      }
    }
    await navigator.clipboard.writeText(shareText);
    setNotice('Entry copied so you can share it with someone you trust.');
    setTimeout(() => setNotice(''), 3500);
  };

  const handleShareClick = (entry: JournalEntry) => {
    if (detectPossibleNames(entry.text)) {
      setShareWarningEntry(entry);
    } else {
      doShare(entry);
    }
  };

  const handleAskDays = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!askQuery.trim()) return;
    setAskLoading(true);
    setAskError('');
    setAskResult(null);
    try {
      const res = await fetch('/api/ask-days', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: askQuery.trim(),
          entries: filteredEntries.map((en) => ({
            id: en.id,
            date: formatShortDate(en.createdAt),
            mood: en.mood,
            text: en.text,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not answer right now.');
      setAskResult(data);
    } catch (err) {
      setAskError(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setAskLoading(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      {/* Header + view switcher */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-3xl sm:text-4xl font-normal">Journal</h1>
          <p className="text-sm" style={{ color: 'var(--ink-muted)' }}>
            One honest sentence is enough. Aura only reflects when you ask.
          </p>
        </div>
        <div
          className="inline-flex p-1 rounded-xl border self-start"
          style={{ backgroundColor: 'var(--surface-muted)', borderColor: 'var(--border-subtle)' }}
        >
          <button
            type="button"
            onClick={() => setMode('entries')}
            className="min-h-[38px] px-4 rounded-lg text-sm font-medium cursor-pointer transition-colors whitespace-nowrap"
            style={{
              backgroundColor: mode === 'entries' ? 'var(--surface)' : 'transparent',
              color: mode === 'entries' ? 'var(--ink)' : 'var(--ink-muted)',
            }}
          >
            Write & entries
          </button>
          <button
            type="button"
            onClick={() => setMode('ask')}
            className="min-h-[38px] px-4 rounded-lg text-sm font-medium cursor-pointer transition-colors whitespace-nowrap"
            style={{
              backgroundColor: mode === 'ask' ? 'var(--surface)' : 'transparent',
              color: mode === 'ask' ? 'var(--ink)' : 'var(--ink-muted)',
            }}
          >
            Ask your days
          </button>
        </div>
      </div>

      {mode === 'ask' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 space-y-6">
            <section className="aura-card p-6 space-y-4">
              <h2 className="font-display text-xl font-normal">Ask your own journal</h2>
              <p className="text-sm" style={{ color: 'var(--ink-muted)' }}>
                On a hard day, it is easy to forget what helped before. Ask something like “What helps me sleep?” — Aura answers using only the entries shown here.
              </p>
              <form onSubmit={handleAskDays} className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="text"
                  value={askQuery}
                  onChange={(e) => setAskQuery(e.target.value)}
                  placeholder="What helps me settle down?"
                  className="min-h-[44px] flex-1 rounded-xl border px-4 text-sm focus:outline-none"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--ink)' }}
                />
                <button
                  type="submit"
                  disabled={askLoading || !askQuery.trim()}
                  className="min-h-[44px] px-5 rounded-xl text-sm font-medium inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-40"
                  style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
                >
                  <Search className="h-4 w-4" />
                  <span>{askLoading ? 'Looking…' : 'Ask'}</span>
                </button>
              </form>
              <p className="text-xs" style={{ color: 'var(--ink-subtle)' }}>
                Sends only the filtered entries below to answer your question. Nothing is stored on the server.
              </p>
              {askError && (
                <p className="text-sm" style={{ color: 'var(--crisis-ink)' }}>
                  {askError}
                </p>
              )}
              {askResult && (
                <div className="rounded-2xl p-5 space-y-3" style={{ backgroundColor: 'var(--accent-soft)' }}>
                  <p className="text-sm leading-relaxed" style={{ color: 'var(--ink)' }}>
                    {askResult.answer}
                  </p>
                  {askResult.matchedEntryIds.length > 0 && (
                    <div className="pt-2 border-t space-y-1.5" style={{ borderColor: 'var(--border)' }}>
                      <p className="text-xs font-medium" style={{ color: 'var(--ink-muted)' }}>
                        Entries used
                      </p>
                      {askResult.matchedEntryIds.map((id) => {
                        const en = state.entries.find((item) => item.id === id);
                        if (!en) return null;
                        return (
                          <p key={id} className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                            {formatShortDate(en.createdAt)} · {en.title || en.text.slice(0, 60)}
                          </p>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </section>
          </div>

          <div className="lg:col-span-5 space-y-6">
            <section className="aura-card p-6 space-y-4">
              <h2 className="font-display text-xl font-normal">This week together</h2>
              <div className="grid grid-cols-7 gap-1.5 text-center">
                {weekDays.map((d) => {
                  const meta = d.mood ? getMoodMeta(d.mood) : null;
                  return (
                    <div
                      key={d.dateStr}
                      className="rounded-xl border py-3 px-1 flex flex-col items-center gap-1 transition-transform hover:-translate-y-0.5"
                      style={{
                        borderColor: meta ? `${meta.color}55` : 'var(--border-subtle)',
                        backgroundColor: meta ? meta.soft : 'var(--bg)',
                      }}
                    >
                      <span className="text-[11px]" style={{ color: 'var(--ink-subtle)' }}>
                        {d.label}
                      </span>
                      <span className="text-[11px] font-semibold truncate max-w-full" style={{ color: meta ? meta.color : 'var(--ink-subtle)' }}>
                        {d.mood || '—'}
                      </span>
                    </div>
                  );
                })}
              </div>
              <p className="text-xs" style={{ color: 'var(--ink-subtle)' }}>
                No streaks, just a gentle view of how your week felt.
              </p>
            </section>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* Composer (5 cols on desktop) */}
          <section className="lg:col-span-5 aura-card p-6 space-y-4 lg:sticky lg:top-24">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-xl font-normal">Write an entry</h2>
              <button
                type="button"
                onClick={() => setPromptIdx((i) => (i === null ? 0 : (i + 1) % JOURNAL_PROMPTS.length))}
                className="min-h-[36px] px-3 rounded-lg border text-xs inline-flex items-center gap-1.5 cursor-pointer"
                style={{ borderColor: 'var(--border)', color: 'var(--ink-muted)' }}
              >
                <Shuffle className="h-3.5 w-3.5" />
                <span>Prompt</span>
              </button>
            </div>

            {promptIdx !== null && (
              <p
                className="text-sm rounded-xl p-3"
                style={{ backgroundColor: 'var(--surface-muted)', color: 'var(--ink)' }}
              >
                {JOURNAL_PROMPTS[promptIdx]}
              </p>
            )}

            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Optional short title"
              className="w-full min-h-[42px] rounded-xl border px-3.5 text-sm focus:outline-none"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--ink)' }}
            />

            <textarea
              ref={composerRef}
              rows={5}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Put down whatever you are carrying…"
              className={`w-full rounded-xl border p-3.5 text-sm leading-relaxed focus:outline-none resize-y ${
                dissolving ? 'aura-dissolve' : ''
              }`}
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--ink)' }}
            />

            {hasCrisis && <CrisisBanner compact onOpenHelp={onOpenHelp} />}

            {/* Mood row */}
            <div className="flex flex-wrap gap-1.5">
              {MOODS.map((m) => {
                const meta = getMoodMeta(m.level);
                const active = mood === m.level;
                return (
                  <button
                    key={m.level}
                    type="button"
                    onClick={() => {
                      setMood(m.level);
                      if (m.level === 'Good') setNameItRecord(undefined);
                    }}
                    className="min-h-[36px] px-3 rounded-xl border text-xs font-semibold cursor-pointer aura-btn-press"
                    style={{
                      borderColor: active ? meta.color : 'var(--border)',
                      backgroundColor: active ? meta.color : 'transparent',
                      color: active ? '#ffffff' : 'var(--ink-muted)',
                    }}
                  >
                    {m.label}
                  </button>
                );
              })}
            </div>

            {/* Voice + Name it + About therapy */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={toggleVoice}
                className="min-h-[40px] px-3.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                style={{
                  borderColor: listening ? 'var(--accent)' : 'var(--border)',
                  backgroundColor: listening ? 'var(--accent-soft)' : 'transparent',
                }}
              >
                {listening ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
                <span>{listening ? 'Stop' : 'Speak'}</span>
              </button>

              {mood !== 'Good' && (
                <button
                  type="button"
                  onClick={() => setNameItOpen(true)}
                  className="min-h-[40px] px-3.5 rounded-xl border text-xs font-medium cursor-pointer"
                  style={{ borderColor: 'var(--border)', color: 'var(--ink)' }}
                >
                  {nameItRecord ? `Named: ${nameItRecord.word}` : 'Name it'}
                </button>
              )}

              <label className="inline-flex items-center gap-2 text-xs cursor-pointer ml-auto" style={{ color: 'var(--ink-muted)' }}>
                <input
                  type="checkbox"
                  checked={aboutTherapy}
                  onChange={(e) => setAboutTherapy(e.target.checked)}
                  className="h-4 w-4 accent-[var(--accent)]"
                />
                <span>About therapy</span>
              </label>
            </div>

            {nameItRecord && (
              <p className="text-xs" style={{ color: 'var(--ink-subtle)' }}>
                Feeling named: <strong>{nameItRecord.word}</strong> ({nameItRecord.family}) · strength{' '}
                {nameItRecord.firstRating} → {nameItRecord.secondRating}
              </p>
            )}

            {todayBody.length > 0 && (
              <label
                className="flex items-start gap-2.5 rounded-xl border p-3 text-xs cursor-pointer"
                style={{
                  borderColor: includeBodyNotes ? 'var(--amber)' : 'var(--border-subtle)',
                  backgroundColor: includeBodyNotes ? 'var(--amber-soft)' : 'var(--bg)',
                  color: includeBodyNotes ? 'var(--amber-ink)' : 'var(--ink-muted)',
                }}
              >
                <input
                  type="checkbox"
                  checked={includeBodyNotes}
                  onChange={(e) => setIncludeBodyNotes(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[var(--amber)] shrink-0"
                />
                <span className="leading-relaxed">
                  <strong>Attach today’s body notes:</strong> {todayBody.join(', ')}
                </span>
              </label>
            )}

            <div className="flex items-center justify-between gap-3 pt-2">
              <button
                type="button"
                onClick={handleLetItGo}
                disabled={!text.trim()}
                className="min-h-[42px] px-3 text-sm cursor-pointer disabled:opacity-40"
                style={{ color: 'var(--ink-subtle)' }}
              >
                Let it go
              </button>
              <button
                type="button"
                onClick={handleSaveEntry}
                disabled={!text.trim()}
                className="min-h-[44px] px-6 rounded-xl text-sm font-medium cursor-pointer disabled:opacity-40"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
              >
                Save to journal
              </button>
            </div>

            {notice && (
              <p className="text-xs" style={{ color: 'var(--accent)' }}>
                {notice}
              </p>
            )}
          </section>

          {/* Entries feed (7 cols on desktop) */}
          <div className="lg:col-span-7 space-y-5">
            {todayBody.length > 0 && (
              <section
                className="rounded-2xl border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                style={{
                  backgroundColor: 'var(--amber-soft)',
                  borderColor: 'color-mix(in srgb, var(--amber) 35%, transparent)',
                }}
              >
                <div className="space-y-1 min-w-0">
                  <p className="text-xs font-semibold" style={{ color: 'var(--amber-ink)' }}>
                    Today’s body notes
                  </p>
                  <p className="text-sm leading-relaxed" style={{ color: 'var(--amber-ink)' }}>
                    {todayBody.join(' · ')}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleWriteAboutBody}
                  className="min-h-[38px] px-3.5 rounded-xl border text-xs font-semibold whitespace-nowrap shrink-0 self-start sm:self-center cursor-pointer aura-btn-press"
                  style={{
                    borderColor: 'var(--amber)',
                    backgroundColor: 'var(--surface)',
                    color: 'var(--amber-ink)',
                  }}
                >
                  Write about this
                </button>
              </section>
            )}

            {/* Progression & Mood Trend Card */}
            <section className="aura-card p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <p className="text-xs font-medium" style={{ color: 'var(--ink-subtle)' }}>
                    How things have been moving
                  </p>
                  <div className="flex items-center gap-2">
                    {progression.direction === 'better' && (
                      <TrendingUp className="h-5 w-5 shrink-0" style={{ color: 'var(--accent)' }} />
                    )}
                    {progression.direction === 'worse' && (
                      <TrendingDown className="h-5 w-5 shrink-0" style={{ color: 'var(--coral)' }} />
                    )}
                    {progression.direction === 'steady' && (
                      <Minus className="h-5 w-5 shrink-0" style={{ color: 'var(--sky)' }} />
                    )}
                    <h2 className="font-display text-xl font-normal" style={{ color: 'var(--ink)' }}>
                      {progression.headline}
                    </h2>
                  </div>
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-muted)' }}>
                    {progression.detail}
                  </p>
                </div>
                {progression.direction === 'worse' && (
                  <button
                    type="button"
                    onClick={onOpenHelp}
                    className="min-h-[34px] px-3 rounded-xl border text-xs font-semibold cursor-pointer shrink-0"
                    style={{
                      borderColor: 'var(--coral)',
                      backgroundColor: 'var(--bg)',
                      color: 'var(--coral)',
                    }}
                  >
                    Open Help now
                  </button>
                )}
              </div>

              {progression.points.length >= 2 && (
                <div className="space-y-1.5 pt-1">
                  <svg
                    viewBox="0 0 360 74"
                    className="w-full h-20 overflow-visible"
                    role="img"
                    aria-label="Mood progression across recent journal entries"
                  >
                    <line x1="12" y1="14" x2="348" y2="14" stroke="var(--border-subtle)" strokeDasharray="3 4" />
                    <line x1="12" y1="38" x2="348" y2="38" stroke="var(--border-subtle)" strokeDasharray="3 4" />
                    <line x1="12" y1="62" x2="348" y2="62" stroke="var(--border-subtle)" strokeDasharray="3 4" />
                    <polyline
                      fill="none"
                      stroke={
                        progression.direction === 'better'
                          ? 'var(--accent)'
                          : progression.direction === 'worse'
                            ? 'var(--coral)'
                            : 'var(--sky)'
                      }
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      points={progression.points
                        .map((pt, idx) => {
                          const x = 12 + (idx / Math.max(1, progression.points.length - 1)) * 336;
                          const y = 62 - ((pt.score - 1) / 4) * 48;
                          return `${x.toFixed(1)},${y.toFixed(1)}`;
                        })
                        .join(' ')}
                    />
                    {progression.points.map((pt, idx) => {
                      const x = 12 + (idx / Math.max(1, progression.points.length - 1)) * 336;
                      const y = 62 - ((pt.score - 1) / 4) * 48;
                      return (
                        <g key={pt.id}>
                          <circle cx={x} cy={y} r="5.5" fill={pt.color} stroke="var(--surface)" strokeWidth="2">
                            <title>{`${pt.date}: ${pt.mood}`}</title>
                          </circle>
                        </g>
                      );
                    })}
                  </svg>
                  <div className="flex items-center justify-between text-[11px] tabular-nums" style={{ color: 'var(--ink-subtle)' }}>
                    <span>{progression.points[0].date} · {progression.points[0].mood}</span>
                    <span>Good ↑  ·  Heavy ↓</span>
                    <span>{progression.points[progression.points.length - 1].date} · {progression.points[progression.points.length - 1].mood}</span>
                  </div>
                </div>
              )}

              {/* How your week felt — scannable 7-day mood count bars */}
              {(() => {
                const cutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
                const weekEntries = state.entries.filter((e) => new Date(e.createdAt).getTime() >= cutoff);
                if (weekEntries.length === 0) return null;
                const levels: MoodLevel[] = ['Heavy', 'Low', 'Okay', 'Lighter', 'Good'];
                const counts = levels.map((level) => ({
                  level,
                  count: weekEntries.filter((e) => e.mood === level).length,
                  meta: getMoodMeta(level),
                }));
                const total = weekEntries.length;
                return (
                  <div className="pt-3 border-t space-y-2.5" style={{ borderColor: 'var(--border-subtle)' }}>
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="text-xs font-semibold" style={{ color: 'var(--ink)' }}>
                        How your week felt
                      </p>
                      <span className="text-[11px] tabular-nums" style={{ color: 'var(--ink-subtle)' }}>
                        {total} {total === 1 ? 'entry' : 'entries'} · last 7 days
                      </span>
                    </div>
                    <div
                      className="flex h-3 w-full rounded-full overflow-hidden gap-0.5"
                      role="img"
                      aria-label={counts.map((c) => `${c.level}: ${c.count}`).join(', ')}
                    >
                      {counts
                        .filter((c) => c.count > 0)
                        .map((c) => (
                          <span
                            key={c.level}
                            className="h-full first:rounded-l-full last:rounded-r-full transition-all duration-300"
                            style={{
                              width: `${(c.count / total) * 100}%`,
                              backgroundColor: c.meta.color,
                            }}
                            title={`${c.level}: ${c.count}`}
                          />
                        ))}
                    </div>
                    <div className="grid grid-cols-5 gap-1.5 text-center">
                      {counts.map((c) => (
                        <div
                          key={c.level}
                          className="rounded-xl py-1.5 px-1 border"
                          style={{
                            backgroundColor: c.count > 0 ? c.meta.soft : 'var(--bg)',
                            borderColor: c.count > 0 ? c.meta.border : 'var(--border-subtle)',
                          }}
                        >
                          <p
                            className="text-sm font-semibold tabular-nums leading-tight"
                            style={{ color: c.count > 0 ? c.meta.color : 'var(--ink-subtle)' }}
                          >
                            {c.count}
                          </p>
                          <p className="text-[10px] font-medium truncate" style={{ color: 'var(--ink-muted)' }}>
                            {c.level}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })()}

              {(progression.nameItShift || progression.topBody || progression.checkInTrends.length > 0) && (
                <div
                  className="pt-3 border-t flex flex-wrap gap-x-5 gap-y-2 text-xs"
                  style={{ borderColor: 'var(--border-subtle)', color: 'var(--ink-muted)' }}
                >
                  {progression.checkInTrends.map((ct) => (
                    <span key={ct.type} className="tabular-nums">
                      <strong>{ct.type}:</strong>{' '}
                      {ct.prev !== undefined ? `${ct.prev} → ${ct.latest}` : ct.latest} ({ct.range})
                    </span>
                  ))}
                  {progression.nameItShift && (
                    <span className="tabular-nums">
                      <strong>Naming feelings:</strong> {progression.nameItShift.from} → {progression.nameItShift.to} avg
                    </span>
                  )}
                  {progression.topBody && (
                    <span>
                      <strong>Most noted body sign:</strong> {progression.topBody[0]} ({progression.topBody[1]}×)
                    </span>
                  )}
                </div>
              )}
            </section>

            {/* Filter bar */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1.5">
                {[
                  { id: 'all', label: 'All' },
                  { id: 'since_session', label: 'Since last session' },
                  { id: 'therapy', label: 'About therapy' },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setFilter(f.id as typeof filter)}
                    className="min-h-[36px] px-3.5 rounded-lg text-xs font-medium cursor-pointer transition-colors"
                    style={{
                      backgroundColor: filter === f.id ? 'var(--accent-soft)' : 'transparent',
                      color: filter === f.id ? 'var(--accent)' : 'var(--ink-muted)',
                    }}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
              <span className="text-xs tabular-nums" style={{ color: 'var(--ink-subtle)' }}>
                {filteredEntries.length} {filteredEntries.length === 1 ? 'entry' : 'entries'}
              </span>
            </div>

            {filteredEntries.length === 0 ? (
              <div className="aura-card p-10 text-center space-y-2">
                <p className="font-display text-xl font-normal">Nothing here yet.</p>
                <p className="text-sm" style={{ color: 'var(--ink-muted)' }}>
                  Write one sentence on the left, or switch filters above.
                </p>
              </div>
            ) : (
              filteredEntries.map((entry, idx) => {
                const prevOlder = filteredEntries[idx + 1];
                const moodDelta = prevOlder ? MOOD_SCORE[entry.mood] - MOOD_SCORE[prevOlder.mood] : null;
                const entryCrisis = detectCrisisText(entry.text);
                const localRead =
                  state.prefs.readingSuggestionsOn && !entryCrisis
                    ? matchLocalReading(entry.text, entry.mood)
                    : null;
                const isEditing = editingId === entry.id;

                return (
                  <article key={entry.id} className="aura-card p-6 space-y-4">
                    {/* Unboxed clean metadata */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs tabular-nums" style={{ color: 'var(--ink-subtle)' }}>
                        <span>{formatDateTime(entry.createdAt)}</span>
                        <span aria-hidden="true">·</span>
                        <span style={{ color: getMoodMeta(entry.mood).color, fontWeight: 600 }}>{entry.mood}</span>
                        {moodDelta !== null && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span
                              style={{
                                color:
                                  moodDelta > 0
                                    ? 'var(--accent)'
                                    : moodDelta < 0
                                      ? 'var(--coral)'
                                      : 'var(--ink-subtle)',
                              }}
                            >
                              {moodDelta > 0
                                ? 'Lighter than previous'
                                : moodDelta < 0
                                  ? 'Heavier than previous'
                                  : 'Same as previous'}
                            </span>
                          </>
                        )}
                        {entry.spoken && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>Spoken</span>
                          </>
                        )}
                        {entry.aboutTherapy && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>About therapy</span>
                          </>
                        )}
                        {entry.isSample && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>Sample entry</span>
                          </>
                        )}
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(entry.id);
                            setEditingText(entry.text);
                          }}
                          className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg cursor-pointer"
                          style={{ color: 'var(--ink-subtle)' }}
                          aria-label="Edit entry"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleShareClick(entry)}
                          className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg cursor-pointer"
                          style={{ color: 'var(--ink-subtle)' }}
                          aria-label="Share this entry"
                        >
                          <Share2 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteEntry(entry.id)}
                          className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg cursor-pointer"
                          style={{ color: 'var(--ink-subtle)' }}
                          aria-label="Delete entry"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    {entry.title && (
                      <h3 className="font-display text-xl font-normal leading-snug">{entry.title}</h3>
                    )}

                    {isEditing ? (
                      <div className="space-y-3">
                        <textarea
                          rows={4}
                          value={editingText}
                          onChange={(e) => setEditingText(e.target.value)}
                          className="w-full rounded-xl border p-3 text-sm"
                          style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--ink)' }}
                        />
                        <p className="text-xs" style={{ color: 'var(--ink-subtle)' }}>
                          Saving changes clears the old reflection because it was about the old words.
                        </p>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              if (editingText.trim()) {
                                onUpdateEntry(entry.id, { text: editingText.trim() }, true);
                              }
                              setEditingId(null);
                            }}
                            className="min-h-[38px] px-4 rounded-lg text-xs font-medium cursor-pointer"
                            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
                          >
                            Save change
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="min-h-[38px] px-3 rounded-lg text-xs border cursor-pointer"
                            style={{ borderColor: 'var(--border)' }}
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <p className="text-sm sm:text-base leading-relaxed whitespace-pre-wrap" style={{ color: 'var(--ink)' }}>
                        {entry.text}
                      </p>
                    )}

                    {entry.nameIt && (
                      <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                        Named: {entry.nameIt.word} ({entry.nameIt.family}) · strength{' '}
                        <span className="tabular-nums">
                          {entry.nameIt.firstRating}
                          {entry.nameIt.secondRating !== undefined ? ` → ${entry.nameIt.secondRating}` : ''}
                        </span>
                      </p>
                    )}

                    {entry.bodySymptoms && entry.bodySymptoms.length > 0 && (
                      <p
                        className="text-xs rounded-xl px-3 py-2 inline-block"
                        style={{ backgroundColor: 'var(--amber-soft)', color: 'var(--amber-ink)' }}
                      >
                        Body notes: {entry.bodySymptoms.join(' · ')}
                      </p>
                    )}

                    {entryCrisis && <CrisisBanner compact onOpenHelp={onOpenHelp} />}

                    {/* Actions row */}
                    <div
                      className="pt-3 border-t flex flex-wrap items-center justify-between gap-3"
                      style={{ borderColor: 'var(--border-subtle)' }}
                    >
                      <button
                        type="button"
                        onClick={() => onToggleTellTherapist(entry)}
                        className="min-h-[38px] px-3.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                        style={{
                          borderColor: entry.tellTherapist ? 'var(--accent)' : 'var(--border)',
                          backgroundColor: entry.tellTherapist ? 'var(--accent-soft)' : 'transparent',
                          color: entry.tellTherapist ? 'var(--accent)' : 'var(--ink-muted)',
                        }}
                      >
                        {entry.tellTherapist ? <Check className="h-3.5 w-3.5" /> : <HeartHandshake className="h-3.5 w-3.5" />}
                        <span>{entry.tellTherapist ? 'In therapist list' : 'Tell my therapist'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleReflect(entry)}
                        disabled={reflectingId === entry.id}
                        className="min-h-[40px] px-4 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
                      >
                        <MessageSquare className="h-3.5 w-3.5" />
                        <span>
                          {reflectingId === entry.id
                            ? 'Reading quietly…'
                            : entry.reflection
                              ? 'Reflect again'
                              : 'Reflect with Aura'}
                        </span>
                      </button>
                    </div>

                    {!entry.reflection && (
                      <p className="text-[11px]" style={{ color: 'var(--ink-subtle)' }}>
                        {entry.bodySymptoms && entry.bodySymptoms.length > 0
                          ? 'Sends only this entry, its attached body notes, short lines from your last 3, and your Settings note. Nothing is stored.'
                          : 'Sends only this entry, short lines from your last 3, and your Settings note. Nothing is stored.'}
                      </p>
                    )}

                    {reflectError?.id === entry.id && (
                      <p className="text-xs" style={{ color: 'var(--crisis-ink)' }}>
                        {reflectError.msg}
                      </p>
                    )}

                    {/* 4-part Warm, Honest, Sympathetic Friend Reflection */}
                    {entry.reflection && (
                      <div className="rounded-2xl p-5 space-y-4" style={{ backgroundColor: 'var(--surface-muted)' }}>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold" style={{ color: 'var(--accent)' }}>
                            Aura’s reflection
                          </span>
                          <button
                            type="button"
                            onClick={() => handleReadAloud(entry)}
                            className="min-h-[32px] px-2.5 rounded-lg text-xs inline-flex items-center gap-1.5 cursor-pointer"
                            style={{ color: 'var(--ink-muted)' }}
                          >
                            {speakingId === entry.id ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                            <span>{speakingId === entry.id ? 'Stop' : 'Listen'}</span>
                          </button>
                        </div>

                        <div className="space-y-3 text-sm leading-relaxed">
                          <div>
                            <p className="text-xs font-medium mb-0.5" style={{ color: 'var(--ink-subtle)' }}>
                              What I’m hearing
                            </p>
                            <p>{entry.reflection.hearing}</p>
                          </div>
                          <div>
                            <p className="text-xs font-medium mb-0.5" style={{ color: 'var(--ink-subtle)' }}>
                              Another way to look at it
                            </p>
                            <p>{entry.reflection.anotherWay}</p>
                          </div>
                          {entry.reflection.notice && (
                            <div>
                              <p className="text-xs font-medium mb-0.5" style={{ color: 'var(--ink-subtle)' }}>
                                Something to gently notice
                              </p>
                              <p>{entry.reflection.notice}</p>
                            </div>
                          )}
                          <div>
                            <p className="text-xs font-medium mb-0.5" style={{ color: 'var(--ink-subtle)' }}>
                              One small step
                            </p>
                            <p>{entry.reflection.smallStep}</p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t text-[11px]" style={{ borderColor: 'var(--border)', color: 'var(--ink-subtle)' }}>
                          <span>Aura is an AI and can be wrong.</span>
                          {entry.reflection.pauseSuggested && (
                            <button
                              type="button"
                              onClick={onOpenPausePlan}
                              className="underline underline-offset-2 font-medium cursor-pointer"
                              style={{ color: 'var(--accent)' }}
                            >
                              Open Pause plan
                            </button>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Local Reading suggestion (never shown when Heavy or crisis) */}
                    {localRead && (
                      <div className="text-xs pt-1 flex flex-wrap items-center justify-between gap-2" style={{ color: 'var(--ink-muted)' }}>
                        <span>
                          A short read that may fit: <strong>{localRead.title}</strong> ({localRead.evidence})
                        </span>
                        <button
                          type="button"
                          onClick={onOpenLearn}
                          className="underline underline-offset-2 cursor-pointer"
                          style={{ color: 'var(--accent)' }}
                        >
                          Open in Learn
                        </button>
                      </div>
                    )}
                  </article>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Name it modal */}
      <NameItModal
        open={nameItOpen}
        onClose={() => setNameItOpen(false)}
        onSave={(rec) => setNameItRecord(rec)}
      />

      {/* Share warning dialog if text appears to name people */}
      {shareWarningEntry && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-6"
          role="dialog"
          aria-modal="true"
          onClick={() => setShareWarningEntry(null)}
        >
          <div
            className="aura-card w-full max-w-sm p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-display text-xl font-normal">Check before sharing</h3>
            <p className="text-sm" style={{ color: 'var(--ink-muted)' }}>
              This entry looks like it names or points to other people. Take a quick look to make sure you’re comfortable sharing it.
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShareWarningEntry(null)}
                className="min-h-[40px] px-4 rounded-xl border text-sm cursor-pointer"
                style={{ borderColor: 'var(--border)' }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = shareWarningEntry;
                  setShareWarningEntry(null);
                  doShare(target);
                }}
                className="min-h-[40px] px-4 rounded-xl text-sm font-medium cursor-pointer"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
              >
                Share anyway
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
