import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Flag,
  Maximize2,
  Plus,
  Printer,
  Trash2,
  X,
} from 'lucide-react';
import {
  BODY_RED_FLAGS,
  BODY_SYMPTOMS,
  CHECKIN_OPTIONS,
  GAD7_QUESTIONS,
  PHQ9_QUESTIONS,
  STORY_TAGS,
} from '../data/content';
import type { AuraState, MyStory, QuestionnaireRecord, TherapyState } from '../types';
import { analyzeBodyLogs, scoreGAD7, scorePHQ9 } from '../utils/safety';
import { formatShortDate } from '../utils/storage';
import { CrisisBanner } from './CrisisBanner';

interface TherapyViewProps {
  state: AuraState;
  onUpdateTherapy: (patch: Partial<TherapyState>) => void;
  onUpdateStory: (story: MyStory) => void;
  onAddCheckIn: (record: QuestionnaireRecord) => void;
  onUpdateCheckInExplanation: (id: string, explanation: string) => void;
  onToggleBodySymptom: (date: string, symptom: string, otherNote?: string) => void;
  onMarkExported: () => void;
  onOpenHelp: () => void;
}

type SubTab = 'sessions' | 'story' | 'checkins' | 'export';

export const TherapyView: React.FC<TherapyViewProps> = ({
  state,
  onUpdateTherapy,
  onUpdateStory,
  onAddCheckIn,
  onUpdateCheckInExplanation,
  onToggleBodySymptom,
  onMarkExported,
  onOpenHelp,
}) => {
  const [subTab, setSubTab] = useState<SubTab>('sessions');

  // Sessions state
  const [newPoint, setNewPoint] = useState('');
  const [roomMode, setRoomMode] = useState(false);
  const [doneModalOpen, setDoneModalOpen] = useState(false);
  const [sessionNotes, setSessionNotes] = useState('');
  const [copyMsg, setCopyMsg] = useState('');

  // My Story share preview state
  const [previewScope, setPreviewScope] = useState<'short' | 'both' | null>(null);

  // Check-ins state
  const [activeQuiz, setActiveQuiz] = useState<'PHQ-9' | 'GAD-7' | null>(null);
  const [quizAnswers, setQuizAnswers] = useState<number[]>([]);
  const [explainingId, setExplainingId] = useState<string | null>(null);
  const [explainErr, setExplainErr] = useState('');
  const [otherBodyText, setOtherBodyText] = useState('');
  const [doctorSummary, setDoctorSummary] = useState('');

  // Export state
  const [range, setRange] = useState<'14d' | '30d' | 'since_export' | 'all'>('14d');
  const [includeEntries, setIncludeEntries] = useState(true);
  const [includeReflections, setIncludeReflections] = useState(false);
  const [includeScores, setIncludeScores] = useState(true);
  const [includeBody, setIncludeBody] = useState(true);
  const [includeStory, setIncludeStory] = useState(true);
  const [exportSummary, setExportSummary] = useState<{
    overview: string;
    themes: string[];
    moodPattern: string;
    worthDiscussing: string[];
  } | null>(null);
  const [exportLoading, setExportLoading] = useState(false);
  const [exportErr, setExportErr] = useState('');

  const { therapy, story } = state;

  // Countdown calculation
  const countdownText = useMemo(() => {
    if (!therapy.nextSessionDate) return 'No upcoming session set';
    const diffMs = new Date(therapy.nextSessionDate).getTime() - Date.now();
    if (diffMs <= 0) return 'Session time is here or passed';
    const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diffMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    if (days > 0) return `In ${days} ${days === 1 ? 'day' : 'days'}, ${hours}h`;
    return `In ${hours} ${hours === 1 ? 'hour' : 'hours'}`;
  }, [therapy.nextSessionDate]);

  // Timeline marks between last and next session
  const timelineMarks = useMemo(() => {
    if (!therapy.lastSessionDate || !therapy.nextSessionDate) return [];
    const start = new Date(therapy.lastSessionDate).getTime();
    const end = new Date(therapy.nextSessionDate).getTime();
    const span = end - start;
    if (span <= 0) return [];
    return state.entries
      .map((e) => {
        const t = new Date(e.createdAt).getTime();
        const pct = ((t - start) / span) * 100;
        return { entry: e, pct };
      })
      .filter((m) => m.pct >= 0 && m.pct <= 100);
  }, [state.entries, therapy.lastSessionDate, therapy.nextSessionDate]);

  const sortedToSay = [...therapy.toSay].sort((a, b) => Number(Boolean(b.sayFirst)) - Number(Boolean(a.sayFirst)));

  const handleAddToSay = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPoint.trim()) return;
    onUpdateTherapy({
      toSay: [
        ...therapy.toSay,
        { id: `ts-${Date.now()}`, text: newPoint.trim(), ticked: false, sayFirst: false },
      ],
    });
    setNewPoint('');
  };

  const handleSaveSession = () => {
    const discussed = therapy.toSay.filter((t) => t.ticked).map((t) => t.text);
    const unsaid = therapy.toSay.filter((t) => !t.ticked);
    const todayStr = new Date().toISOString().slice(0, 10);
    onUpdateTherapy({
      lastSessionDate: todayStr,
      toSay: unsaid,
      sessions: [
        {
          id: `sess-${Date.now()}`,
          date: todayStr,
          notes: sessionNotes.trim() || 'Session completed.',
          discussed,
        },
        ...therapy.sessions,
      ],
    });
    setSessionNotes('');
    setDoneModalOpen(false);
  };

  const copyToClipboard = async (content: string, msg: string) => {
    await navigator.clipboard.writeText(content);
    setCopyMsg(msg);
    setTimeout(() => setCopyMsg(''), 3000);
  };

  // Quiz helpers
  const startQuiz = (type: 'PHQ-9' | 'GAD-7') => {
    setActiveQuiz(type);
    setQuizAnswers(new Array(type === 'PHQ-9' ? 9 : 7).fill(0));
    setExplainErr('');
  };

  const submitQuiz = () => {
    if (!activeQuiz) return;
    const result = activeQuiz === 'PHQ-9' ? scorePHQ9(quizAnswers) : scoreGAD7(quizAnswers);
    const record: QuestionnaireRecord = {
      id: `ci-${Date.now()}`,
      type: activeQuiz,
      answers: [...quizAnswers],
      score: result.score,
      range: result.range,
      nextStep: result.nextStep,
      selfHarmFlag: result.selfHarmFlag,
      createdAt: new Date().toISOString(),
    };
    onAddCheckIn(record);
    setActiveQuiz(null);
  };

  const handleExplainScore = async (rec: QuestionnaireRecord) => {
    setExplainingId(rec.id);
    setExplainErr('');
    try {
      const questions = rec.type === 'PHQ-9' ? PHQ9_QUESTIONS : GAD7_QUESTIONS;
      const answersSummary = questions
        .map((q, i) => `${i + 1}. ${q}: ${CHECKIN_OPTIONS[rec.answers[i]]?.label ?? 'Not at all'}`)
        .join('; ');
      const res = await fetch('/api/explain-score', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          questionnaire: rec.type,
          score: rec.score,
          range: rec.range,
          answersSummary,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not explain right now.');
      onUpdateCheckInExplanation(rec.id, data.explanation);
    } catch (err) {
      setExplainErr(err instanceof Error ? err.message : 'Could not explain right now.');
    } finally {
      setExplainingId(null);
    }
  };

  // Body check-in 14-day stats
  const bodyPatterns = useMemo(() => analyzeBodyLogs(state.bodyLogs), [state.bodyLogs]);
  const todayStr = new Date().toISOString().slice(0, 10);
  const todaySymptoms = state.bodyLogs.find((b) => b.date === todayStr)?.symptoms ?? [];
  const defaultDoctorNote =
    bodyPatterns.length > 0
      ? `In the past 14 days, I noticed:\n${bodyPatterns.map((p) => `- ${p.symptom}: ${p.days} of 14 days`).join('\n')}`
      : 'No body symptoms logged in the past 14 days.';

  // Export filter
  const exportEntries = useMemo(() => {
    const now = Date.now();
    let cutoff = 0;
    if (range === '14d') cutoff = now - 14 * 86400000;
    else if (range === '30d') cutoff = now - 30 * 86400000;
    else if (range === 'since_export' && state.prefs.lastExportDate) {
      cutoff = new Date(state.prefs.lastExportDate).getTime();
    }
    return state.entries.filter((e) => new Date(e.createdAt).getTime() >= cutoff);
  }, [state.entries, state.prefs.lastExportDate, range]);

  const buildExportPlainText = () => {
    const lines: string[] = ['Aura — Therapist Summary', `Prepared on ${formatShortDate(new Date().toISOString())}`, ''];
    if (exportSummary) {
      lines.push('OVERVIEW', exportSummary.overview, '');
      if (exportSummary.themes.length) lines.push('THEMES', ...exportSummary.themes.map((t) => `- ${t}`), '');
      lines.push('MOOD PATTERN', exportSummary.moodPattern, '');
      if (exportSummary.worthDiscussing.length) {
        lines.push('WORTH DISCUSSING', ...exportSummary.worthDiscussing.map((t) => `- ${t}`), '');
      }
    }
    if (includeStory && (story.short || story.fuller)) {
      lines.push('MY STORY (SHARED LAYERS — PRIVATE NOTE EXCLUDED)');
      if (story.tags.length) lines.push(`Themes: ${story.tags.join(', ')}`);
      if (story.short) lines.push(`Short: ${story.short}`);
      if (story.fuller) lines.push(`Fuller: ${story.fuller}`);
      lines.push('');
    }
    if (includeScores && state.checkIns.length) {
      lines.push('CHECK-IN SCORES');
      state.checkIns.slice(0, 4).forEach((c) => {
        lines.push(`- ${formatShortDate(c.createdAt)} · ${c.type}: ${c.score} (${c.range})`);
      });
      lines.push('');
    }
    if (includeBody && bodyPatterns.length) {
      lines.push('BODY NOTES (LAST 14 DAYS)');
      bodyPatterns.forEach((p) => lines.push(`- ${p.symptom}: ${p.days} of 14 days`));
      lines.push('');
    }
    if (includeEntries && exportEntries.length) {
      lines.push('JOURNAL ENTRIES');
      exportEntries.forEach((e) => {
        lines.push(`${formatShortDate(e.createdAt)} (${e.mood}): ${e.text}`);
        if (includeReflections && e.reflection) {
          lines.push(`  Reflection note: ${e.reflection.hearing}`);
        }
      });
    }
    return lines.join('\n');
  };

  const handleGenerateExportSummary = async () => {
    setExportLoading(true);
    setExportErr('');
    try {
      const res = await fetch('/api/therapist-summary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dateRange: range === '14d' ? 'Last 2 weeks' : range === '30d' ? 'Last month' : range === 'since_export' ? 'Since last export' : 'All saved entries',
          entries: includeEntries
            ? exportEntries.map((e) => ({ date: formatShortDate(e.createdAt), mood: e.mood, text: e.text }))
            : [],
          moodSummary: includeScores
            ? state.checkIns.slice(0, 4).map((c) => `${c.type}: ${c.score} (${c.range}) on ${formatShortDate(c.createdAt)}`).join('; ')
            : '',
          bodySummary: includeBody ? bodyPatterns.map((p) => `${p.symptom} (${p.days}/14 days)`).join(', ') : '',
          storyShort: includeStory ? story.short : '',
          storyFuller: includeStory ? story.fuller : '',
          // story.privateNote is NEVER transmitted
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not generate summary.');
      setExportSummary(data);
    } catch (err) {
      setExportErr(err instanceof Error ? err.message : 'Could not generate summary.');
    } finally {
      setExportLoading(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      {/* Header + Sub-tabs */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 no-print">
        <div className="space-y-1">
          <h1 className="font-display text-3xl sm:text-4xl font-normal">Therapy & My Story</h1>
          <p className="text-sm" style={{ color: 'var(--ink-muted)' }}>
            Keep talking points, tell your history once, track check-ins, and export what you choose.
          </p>
        </div>
        <div
          className="inline-flex p-1 rounded-xl border overflow-x-auto max-w-full"
          style={{ backgroundColor: 'var(--surface-muted)', borderColor: 'var(--border-subtle)' }}
        >
          {(
            [
              { id: 'sessions', label: 'Sessions' },
              { id: 'story', label: 'My Story' },
              { id: 'checkins', label: 'Check-ins' },
              { id: 'export', label: 'Export' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className="min-h-[38px] px-4 rounded-lg text-sm font-medium whitespace-nowrap cursor-pointer transition-colors"
              style={{
                backgroundColor: subTab === t.id ? 'var(--surface)' : 'transparent',
                color: subTab === t.id ? 'var(--ink)' : 'var(--ink-muted)',
              }}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {copyMsg && (
        <p className="text-xs no-print" style={{ color: 'var(--accent)' }}>
          {copyMsg}
        </p>
      )}

      {/* TAB 1: SESSIONS */}
      {subTab === 'sessions' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 space-y-6">
            {/* Next session countdown + timeline */}
            <section className="aura-card p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-xs" style={{ color: 'var(--ink-subtle)' }}>
                    Next session
                  </p>
                  <p className="font-display text-2xl font-normal tabular-nums mt-0.5">{countdownText}</p>
                </div>
                <div className="flex flex-wrap gap-3 text-xs">
                  <label className="space-y-1">
                    <span className="block" style={{ color: 'var(--ink-subtle)' }}>Last visit</span>
                    <input
                      type="date"
                      value={therapy.lastSessionDate ?? ''}
                      onChange={(e) => onUpdateTherapy({ lastSessionDate: e.target.value })}
                      className="min-h-[36px] rounded-lg border px-2.5 tabular-nums"
                      style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--ink)' }}
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="block" style={{ color: 'var(--ink-subtle)' }}>Next visit</span>
                    <input
                      type="datetime-local"
                      value={therapy.nextSessionDate ?? ''}
                      onChange={(e) => onUpdateTherapy({ nextSessionDate: e.target.value })}
                      className="min-h-[36px] rounded-lg border px-2.5 tabular-nums"
                      style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--ink)' }}
                    />
                  </label>
                </div>
              </div>

              {/* Timeline line between sessions */}
              <div className="space-y-2 pt-2">
                <div className="relative h-2 rounded-full" style={{ backgroundColor: 'var(--surface-muted)' }}>
                  {timelineMarks.map((m) => (
                    <div
                      key={m.entry.id}
                      title={`${formatShortDate(m.entry.createdAt)}: ${m.entry.title || m.entry.text.slice(0, 40)}`}
                      className="absolute top-1/2 -translate-y-1/2 h-3.5 w-3.5 rounded-full border-2"
                      style={{
                        left: `${Math.min(96, Math.max(2, m.pct))}%`,
                        backgroundColor: 'var(--accent)',
                        borderColor: 'var(--surface)',
                      }}
                    />
                  ))}
                </div>
                <div className="flex justify-between text-[11px] tabular-nums" style={{ color: 'var(--ink-subtle)' }}>
                  <span>Last: {therapy.lastSessionDate ? formatShortDate(therapy.lastSessionDate) : '—'}</span>
                  <span>{timelineMarks.length} {timelineMarks.length === 1 ? 'entry' : 'entries'} between sessions</span>
                  <span>Next: {therapy.nextSessionDate ? formatShortDate(therapy.nextSessionDate) : '—'}</span>
                </div>
              </div>
            </section>

            {/* To say list */}
            <section className="aura-card p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-xl font-normal">To say</h2>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      copyToClipboard(
                        sortedToSay.map((t) => `${t.sayFirst ? '[First] ' : ''}${t.text}`).join('\n'),
                        'Talking points copied.'
                      )
                    }
                    className="min-h-[38px] px-3 rounded-lg border text-xs inline-flex items-center gap-1.5 cursor-pointer"
                    style={{ borderColor: 'var(--border)', color: 'var(--ink-muted)' }}
                  >
                    <Copy className="h-3.5 w-3.5" /> Copy
                  </button>
                  <button
                    type="button"
                    onClick={() => setRoomMode(true)}
                    className="min-h-[38px] px-3.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                    style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
                  >
                    <Maximize2 className="h-3.5 w-3.5" /> Open my list
                  </button>
                </div>
              </div>

              <form onSubmit={handleAddToSay} className="flex gap-2">
                <input
                  type="text"
                  value={newPoint}
                  onChange={(e) => setNewPoint(e.target.value)}
                  placeholder="Add something you want to remember to bring up…"
                  className="min-h-[42px] flex-1 rounded-xl border px-3.5 text-sm"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--ink)' }}
                />
                <button
                  type="submit"
                  className="min-h-[42px] px-4 rounded-xl border text-sm font-medium inline-flex items-center gap-1.5 cursor-pointer"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <Plus className="h-4 w-4" /> Add
                </button>
              </form>

              {sortedToSay.length === 0 ? (
                <p className="text-sm py-4" style={{ color: 'var(--ink-subtle)' }}>
                  Your list is empty. Add a point here or tap “Tell my therapist” on any Journal entry.
                </p>
              ) : (
                <ul className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                  {sortedToSay.map((item) => (
                    <li key={item.id} className="py-3 flex items-start justify-between gap-3">
                      <label className="flex items-start gap-3 flex-1 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(item.ticked)}
                          onChange={() =>
                            onUpdateTherapy({
                              toSay: therapy.toSay.map((t) =>
                                t.id === item.id ? { ...t, ticked: !t.ticked } : t
                              ),
                            })
                          }
                          className="mt-1 h-4 w-4 accent-[var(--accent)]"
                        />
                        <div className="space-y-0.5">
                          <p className={`text-sm ${item.ticked ? 'line-through opacity-55' : ''}`}>
                            {item.sayFirst && (
                              <span className="font-semibold mr-1.5" style={{ color: 'var(--accent)' }}>
                                Say this first ·
                              </span>
                            )}
                            {item.text}
                          </p>
                          {item.entryId && (
                            <p className="text-[11px]" style={{ color: 'var(--ink-subtle)' }}>
                              Linked from Journal
                            </p>
                          )}
                        </div>
                      </label>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateTherapy({
                              toSay: therapy.toSay.map((t) => ({
                                ...t,
                                sayFirst: t.id === item.id ? !t.sayFirst : false,
                              })),
                            })
                          }
                          className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg cursor-pointer"
                          style={{ color: item.sayFirst ? 'var(--accent)' : 'var(--ink-subtle)' }}
                          title="Mark as Say this first"
                        >
                          <Flag className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateTherapy({ toSay: therapy.toSay.filter((t) => t.id !== item.id) })
                          }
                          className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg cursor-pointer"
                          style={{ color: 'var(--ink-subtle)' }}
                          aria-label="Remove point"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}

              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => setDoneModalOpen(true)}
                  className="min-h-[42px] px-4 rounded-xl border text-sm font-medium cursor-pointer"
                  style={{ borderColor: 'var(--accent)', color: 'var(--accent)', backgroundColor: 'var(--accent-soft)' }}
                >
                  We’re done, write it down
                </button>
              </div>
            </section>
          </div>

          {/* Past sessions log */}
          <div className="lg:col-span-5 space-y-6">
            <section className="aura-card p-6 space-y-4">
              <h2 className="font-display text-xl font-normal">Past sessions</h2>
              {therapy.sessions.length === 0 ? (
                <p className="text-sm" style={{ color: 'var(--ink-subtle)' }}>
                  When a visit ends, tap “We’re done, write it down” to keep a quiet log here.
                </p>
              ) : (
                <div className="space-y-4">
                  {therapy.sessions.map((s) => (
                    <div key={s.id} className="pb-4 border-b last:border-b-0 last:pb-0 space-y-1.5" style={{ borderColor: 'var(--border-subtle)' }}>
                      <p className="text-xs tabular-nums" style={{ color: 'var(--ink-subtle)' }}>
                        {formatShortDate(s.date)}
                      </p>
                      <p className="text-sm leading-relaxed">{s.notes}</p>
                      {s.discussed.length > 0 && (
                        <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                          Discussed: {s.discussed.join(' · ')}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {/* TAB 2: MY STORY (Tell it once) */}
      {subTab === 'story' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 space-y-6">
            <section className="aura-card p-6 space-y-5">
              <div className="space-y-1">
                <h2 className="font-display text-2xl font-normal">My Story: tell it once</h2>
                <p className="text-sm" style={{ color: 'var(--ink-muted)' }}>
                  Write your background once so you do not have to repeat your whole history to every new person or counsellor.
                </p>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-medium" style={{ color: 'var(--ink-subtle)' }}>
                  Themes for things you can’t easily put into words
                </p>
                <div className="flex flex-wrap gap-2">
                  {STORY_TAGS.map((tag) => {
                    const active = story.tags.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() =>
                          onUpdateStory({
                            ...story,
                            tags: active ? story.tags.filter((t) => t !== tag) : [...story.tags, tag],
                          })
                        }
                        className="min-h-[38px] px-3.5 rounded-xl border text-xs font-medium cursor-pointer"
                        style={{
                          borderColor: active ? 'var(--accent)' : 'var(--border)',
                          backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg)',
                          color: active ? 'var(--accent)' : 'var(--ink-muted)',
                        }}
                      >
                        {tag}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-semibold block">Short version</label>
                <p className="text-xs" style={{ color: 'var(--ink-subtle)' }}>
                  A few plain lines anyone could read.
                </p>
                <textarea
                  rows={3}
                  value={story.short}
                  onChange={(e) => onUpdateStory({ ...story, short: e.target.value })}
                  className="w-full rounded-xl border p-3.5 text-sm leading-relaxed"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--ink)' }}
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-semibold block">Fuller version</label>
                <p className="text-xs" style={{ color: 'var(--ink-subtle)' }}>
                  Details a counsellor or close friend may need before a first conversation.
                </p>
                <textarea
                  rows={5}
                  value={story.fuller}
                  onChange={(e) => onUpdateStory({ ...story, fuller: e.target.value })}
                  className="w-full rounded-xl border p-3.5 text-sm leading-relaxed"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--ink)' }}
                />
              </div>

              <div className="space-y-2 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                <label className="text-sm font-semibold block">Private version — for your eyes only</label>
                <p className="text-xs" style={{ color: 'var(--ink-subtle)' }}>
                  Never included in any preview, copy, share, or therapist export.
                </p>
                <textarea
                  rows={3}
                  value={story.privateNote}
                  onChange={(e) => onUpdateStory({ ...story, privateNote: e.target.value })}
                  className="w-full rounded-xl border p-3.5 text-sm leading-relaxed"
                  style={{ backgroundColor: 'var(--surface-muted)', borderColor: 'var(--border)', color: 'var(--ink)' }}
                />
              </div>
            </section>
          </div>

          <div className="lg:col-span-4 space-y-4">
            <section className="aura-card p-6 space-y-4">
              <h3 className="font-display text-lg font-normal">Preview before sending</h3>
              <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                See exactly what the other person will read before copying a word.
              </p>
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => setPreviewScope('short')}
                  className="w-full min-h-[42px] rounded-xl border text-sm font-medium cursor-pointer"
                  style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
                >
                  Preview short version
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewScope('both')}
                  className="w-full min-h-[42px] rounded-xl text-sm font-medium cursor-pointer"
                  style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
                >
                  Preview short + fuller
                </button>
              </div>
            </section>
          </div>
        </div>
      )}

      {/* TAB 3: CHECK-INS (PHQ-9, GAD-7, Body check-in) */}
      {subTab === 'checkins' && (
        <div className="space-y-8">
          {activeQuiz ? (
            <section className="aura-card p-6 sm:p-8 max-w-3xl space-y-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="font-display text-2xl font-normal">
                    {activeQuiz === 'PHQ-9' ? 'PHQ-9 Low mood check-in' : 'GAD-7 Anxiety check-in'}
                  </h2>
                  <p className="text-sm mt-1" style={{ color: 'var(--ink-muted)' }}>
                    Over the last 2 weeks, how often have you been bothered by any of the following?
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveQuiz(null)}
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-full border cursor-pointer"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                {(activeQuiz === 'PHQ-9' ? PHQ9_QUESTIONS : GAD7_QUESTIONS).map((q, idx) => (
                  <div key={idx} className="py-4 space-y-3">
                    <p className="text-sm font-medium">
                      <span className="tabular-nums opacity-60 mr-2">{idx + 1}.</span>
                      {q}
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {CHECKIN_OPTIONS.map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() =>
                            setQuizAnswers((prev) => {
                              const next = [...prev];
                              next[idx] = opt.value;
                              return next;
                            })
                          }
                          className="min-h-[40px] px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer"
                          style={{
                            borderColor: quizAnswers[idx] === opt.value ? 'var(--accent)' : 'var(--border)',
                            backgroundColor: quizAnswers[idx] === opt.value ? 'var(--accent-soft)' : 'var(--bg)',
                            color: quizAnswers[idx] === opt.value ? 'var(--accent)' : 'var(--ink-muted)',
                          }}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              {activeQuiz === 'PHQ-9' && (quizAnswers[8] ?? 0) >= 1 && (
                <CrisisBanner onOpenHelp={onOpenHelp} />
              )}

              <div className="flex items-center justify-between gap-4 pt-2">
                <p className="text-xs" style={{ color: 'var(--ink-subtle)' }}>
                  Calculated by fixed rules on this device. This is not a diagnosis.
                </p>
                <button
                  type="button"
                  onClick={submitQuiz}
                  className="min-h-[44px] px-6 rounded-xl text-sm font-medium cursor-pointer"
                  style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
                >
                  See result
                </button>
              </div>
            </section>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* PHQ-9 & GAD-7 */}
              <div className="lg:col-span-7 space-y-6">
                <section className="aura-card p-6 space-y-4">
                  <div className="space-y-1">
                    <h2 className="font-display text-xl font-normal">Mood & anxiety check-ins</h2>
                    <p className="text-sm" style={{ color: 'var(--ink-muted)' }}>
                      Standard questionnaires scored by fixed rules — never decided by AI. Not a diagnosis. Useful to repeat every two weeks or bring to a professional.
                    </p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => startQuiz('PHQ-9')}
                      className="min-h-[64px] rounded-xl border p-4 text-left cursor-pointer"
                      style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
                    >
                      <p className="font-medium text-sm">PHQ-9 · Low mood</p>
                      <p className="text-xs mt-0.5" style={{ color: 'var(--ink-subtle)' }}>
                        9 questions · ~2 minutes
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => startQuiz('GAD-7')}
                      className="min-h-[64px] rounded-xl border p-4 text-left cursor-pointer"
                      style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
                    >
                      <p className="font-medium text-sm">GAD-7 · Anxiety</p>
                      <p className="text-xs mt-0.5" style={{ color: 'var(--ink-subtle)' }}>
                        7 questions · ~2 minutes
                      </p>
                    </button>
                  </div>
                </section>

                {/* Past check-ins */}
                {state.checkIns.length > 0 && (
                  <section className="space-y-4">
                    <h3 className="font-display text-lg font-normal">Past results</h3>
                    {explainErr && (
                      <p className="text-xs" style={{ color: 'var(--crisis-ink)' }}>
                        {explainErr}
                      </p>
                    )}
                    {state.checkIns.map((rec) => (
                      <div key={rec.id} className="aura-card p-5 space-y-3">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <p className="font-display text-xl tabular-nums">
                            {rec.type}: {rec.score} · {rec.range}
                          </p>
                          <span className="text-xs tabular-nums" style={{ color: 'var(--ink-subtle)' }}>
                            {formatShortDate(rec.createdAt)} · Not a diagnosis
                          </span>
                        </div>
                        <p className="text-sm" style={{ color: 'var(--ink-muted)' }}>
                          {rec.nextStep}
                        </p>
                        {rec.selfHarmFlag && <CrisisBanner compact onOpenHelp={onOpenHelp} />}
                        {rec.aiExplanation ? (
                          <div className="rounded-xl p-4 text-sm leading-relaxed" style={{ backgroundColor: 'var(--surface-muted)' }}>
                            {rec.aiExplanation}
                            <p className="text-[11px] mt-2" style={{ color: 'var(--ink-subtle)' }}>
                              Aura is an AI and can be wrong. Fixed rules calculated the score above.
                            </p>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleExplainScore(rec)}
                            disabled={explainingId === rec.id}
                            className="text-xs font-medium underline underline-offset-4 cursor-pointer disabled:opacity-50"
                            style={{ color: 'var(--accent)' }}
                          >
                            {explainingId === rec.id ? 'Writing plain explanation…' : 'Explain this result in plain words'}
                          </button>
                        )}
                        <p className="text-[11px]" style={{ color: 'var(--ink-subtle)' }}>
                          Only the questionnaire answers and score are sent — never your journal.
                        </p>
                      </div>
                    ))}
                  </section>
                )}
              </div>

              {/* Body check-in 14-day view */}
              <div className="lg:col-span-5 space-y-6">
                <section className="aura-card p-6 space-y-4">
                  <div>
                    <h2 className="font-display text-xl font-normal">Body check-in</h2>
                    <p className="text-xs mt-0.5" style={{ color: 'var(--ink-muted)' }}>
                      No weight tracking and no medicine advice.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {BODY_SYMPTOMS.map((sym) => {
                      const active = todaySymptoms.includes(sym);
                      return (
                        <button
                          key={sym}
                          type="button"
                          onClick={() => onToggleBodySymptom(todayStr, sym)}
                          className="min-h-[38px] px-3 rounded-lg border text-xs font-medium cursor-pointer"
                          style={{
                            borderColor: active ? 'var(--accent)' : 'var(--border)',
                            backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg)',
                            color: active ? 'var(--accent)' : 'var(--ink)',
                          }}
                        >
                          {sym}
                        </button>
                      );
                    })}
                    {todaySymptoms
                      .filter((sym) => !BODY_SYMPTOMS.includes(sym))
                      .map((sym) => (
                        <button
                          key={sym}
                          type="button"
                          onClick={() => onToggleBodySymptom(todayStr, sym)}
                          aria-label={`Remove ${sym}`}
                          className="min-h-[38px] px-3 rounded-lg border text-xs font-medium cursor-pointer"
                          style={{
                            borderColor: 'var(--amber)',
                            backgroundColor: 'var(--amber-soft)',
                            color: 'var(--amber-ink)',
                          }}
                        >
                          {sym} ×
                        </button>
                      ))}
                  </div>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const cleaned = otherBodyText.trim().replace(/\s+/g, ' ');
                      if (!cleaned) return;
                      const exists = todaySymptoms.some(
                        (s) => s.toLowerCase() === cleaned.toLowerCase()
                      );
                      if (!exists) {
                        const matchedPreset = BODY_SYMPTOMS.find(
                          (s) => s.toLowerCase() === cleaned.toLowerCase()
                        );
                        onToggleBodySymptom(todayStr, matchedPreset ?? cleaned);
                      }
                      setOtherBodyText('');
                    }}
                    className="flex gap-2"
                  >
                    <input
                      type="text"
                      value={otherBodyText}
                      onChange={(e) => setOtherBodyText(e.target.value)}
                      maxLength={60}
                      placeholder="Something else in your words…"
                      className="min-h-[38px] flex-1 rounded-lg border px-3 text-xs"
                      style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--ink)' }}
                    />
                    <button
                      type="submit"
                      disabled={!otherBodyText.trim()}
                      className="min-h-[38px] px-3 rounded-lg border text-xs cursor-pointer disabled:opacity-40"
                      style={{ borderColor: 'var(--border)' }}
                    >
                      Add
                    </button>
                  </form>

                  {/* 14-day patterns */}
                  <div className="space-y-2 pt-3 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                    <p className="text-xs font-medium" style={{ color: 'var(--ink-subtle)' }}>
                      Last 14 days
                    </p>
                    {bodyPatterns.length === 0 ? (
                      <p className="text-xs" style={{ color: 'var(--ink-subtle)' }}>
                        No patterns yet.
                      </p>
                    ) : (
                      bodyPatterns.map((p) => (
                        <div key={p.symptom} className="space-y-1">
                          <div className="flex items-center justify-between text-sm">
                            <span>{p.symptom}</span>
                            <span className="tabular-nums text-xs" style={{ color: 'var(--ink-muted)' }}>
                              {p.days} of the last 14 days
                            </span>
                          </div>
                          {p.worthShowingDoctor && (
                            <p className="text-xs rounded-lg p-2" style={{ backgroundColor: 'var(--warn-bg)', color: 'var(--warn-ink)' }}>
                              This showed up on 7 or more days — it is worth showing a doctor.
                            </p>
                          )}
                        </div>
                      ))
                    )}
                  </div>

                  {/* Red flags */}
                  <div className="rounded-xl p-3.5 space-y-1.5 text-xs" style={{ backgroundColor: 'var(--warn-bg)', color: 'var(--warn-ink)' }}>
                    <p className="font-semibold">Signs that need a doctor the same day:</p>
                    <ul className="list-disc pl-4 space-y-0.5">
                      {BODY_RED_FLAGS.map((rf) => (
                        <li key={rf}>{rf}</li>
                      ))}
                    </ul>
                  </div>

                  {/* Editable summary for a doctor */}
                  <div className="space-y-2 pt-2">
                    <label className="text-xs font-medium block">Editable summary for a doctor</label>
                    <textarea
                      rows={3}
                      value={doctorSummary || defaultDoctorNote}
                      onChange={(e) => setDoctorSummary(e.target.value)}
                      className="w-full rounded-xl border p-2.5 text-xs leading-relaxed"
                      style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--ink)' }}
                    />
                    <button
                      type="button"
                      onClick={() => copyToClipboard(doctorSummary || defaultDoctorNote, 'Doctor note copied.')}
                      className="text-xs underline underline-offset-4 cursor-pointer"
                      style={{ color: 'var(--accent)' }}
                    >
                      Copy summary
                    </button>
                  </div>
                </section>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: EXPORT FOR MY THERAPIST */}
      {subTab === 'export' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <section className="lg:col-span-5 aura-card p-6 space-y-5 no-print">
            <div>
              <h2 className="font-display text-xl font-normal">Export for my therapist</h2>
              <p className="text-xs mt-1" style={{ color: 'var(--ink-muted)' }}>
                Pick what to include. Your Private story layer is never included.
              </p>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold">Date range</p>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { id: '14d', label: 'Last 2 weeks' },
                  { id: '30d', label: 'Last month' },
                  { id: 'since_export', label: 'Since last export' },
                  { id: 'all', label: 'All entries' },
                ].map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setRange(r.id as typeof range)}
                    className="min-h-[38px] px-3 rounded-lg border text-xs font-medium cursor-pointer"
                    style={{
                      borderColor: range === r.id ? 'var(--accent)' : 'var(--border)',
                      backgroundColor: range === r.id ? 'var(--accent-soft)' : 'var(--bg)',
                      color: range === r.id ? 'var(--accent)' : 'var(--ink-muted)',
                    }}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2 text-sm">
              <p className="text-xs font-semibold">Include</p>
              {[
                { label: `Journal entries (${exportEntries.length})`, checked: includeEntries, set: setIncludeEntries },
                { label: 'Aura reflections attached to entries', checked: includeReflections, set: setIncludeReflections },
                { label: 'PHQ-9 / GAD-7 check-in scores', checked: includeScores, set: setIncludeScores },
                { label: 'Body check-in patterns', checked: includeBody, set: setIncludeBody },
                { label: 'My Story (Short & Fuller only)', checked: includeStory, set: setIncludeStory },
              ].map((opt) => (
                <label key={opt.label} className="flex items-center gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={opt.checked}
                    onChange={(e) => opt.set(e.target.checked)}
                    className="h-4 w-4 accent-[var(--accent)]"
                  />
                  <span>{opt.label}</span>
                </label>
              ))}
            </div>

            <div className="space-y-2 pt-2">
              <button
                type="button"
                onClick={handleGenerateExportSummary}
                disabled={exportLoading}
                className="w-full min-h-[42px] rounded-xl text-sm font-medium cursor-pointer disabled:opacity-50"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
              >
                {exportLoading ? 'Preparing summary…' : 'Create optional AI summary'}
              </button>
              <p className="text-[11px]" style={{ color: 'var(--ink-subtle)' }}>
                Sends only the sections checked above. Private story never leaves your device.
              </p>
              {exportErr && (
                <p className="text-xs" style={{ color: 'var(--crisis-ink)' }}>
                  {exportErr}
                </p>
              )}
            </div>

            <div className="flex flex-wrap gap-2 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
              <button
                type="button"
                onClick={() => {
                  copyToClipboard(buildExportPlainText(), 'Summary copied to clipboard.');
                  onMarkExported();
                }}
                className="min-h-[40px] flex-1 px-3 rounded-xl border text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                style={{ borderColor: 'var(--border)' }}
              >
                <Copy className="h-3.5 w-3.5" /> Copy text
              </button>
              <button
                type="button"
                onClick={() => {
                  onMarkExported();
                  window.print();
                }}
                className="min-h-[40px] flex-1 px-3 rounded-xl border text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                style={{ borderColor: 'var(--border)' }}
              >
                <Printer className="h-3.5 w-3.5" /> Save PDF / Print
              </button>
            </div>
          </section>

          <section className="lg:col-span-7 aura-card p-6 sm:p-8 space-y-5">
            <h3 className="font-display text-2xl font-normal">Export preview</h3>
            <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed" style={{ color: 'var(--ink)' }}>
              {buildExportPlainText()}
            </pre>
          </section>
        </div>
      )}

      {/* Full-screen large-type room view for therapist session */}
      {roomMode && (
        <div
          className="fixed inset-0 z-50 p-6 sm:p-10 flex flex-col justify-between overflow-y-auto"
          style={{ backgroundColor: 'var(--bg)', color: 'var(--ink)' }}
        >
          <div className="max-w-3xl w-full mx-auto space-y-8">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-3xl font-normal">My therapy list</h2>
              <button
                type="button"
                onClick={() => setRoomMode(false)}
                className="min-h-[48px] px-5 rounded-xl border text-sm font-medium cursor-pointer"
                style={{ borderColor: 'var(--border)' }}
              >
                Close
              </button>
            </div>
            {sortedToSay.length === 0 ? (
              <p className="text-xl" style={{ color: 'var(--ink-muted)' }}>
                Nothing on your list right now.
              </p>
            ) : (
              <ul className="space-y-5">
                {sortedToSay.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateTherapy({
                          toSay: therapy.toSay.map((t) =>
                            t.id === item.id ? { ...t, ticked: !t.ticked } : t
                          ),
                        })
                      }
                      className="w-full text-left flex items-start gap-4 cursor-pointer"
                    >
                      <span
                        className="mt-1.5 h-8 w-8 rounded-lg border-2 flex items-center justify-center shrink-0"
                        style={{
                          borderColor: 'var(--accent)',
                          backgroundColor: item.ticked ? 'var(--accent)' : 'transparent',
                          color: 'var(--accent-ink)',
                        }}
                      >
                        {item.ticked && <Check className="h-5 w-5" />}
                      </span>
                      <span
                        className={`font-display text-2xl sm:text-3xl leading-snug ${
                          item.ticked ? 'line-through opacity-45' : ''
                        }`}
                      >
                        {item.sayFirst && '★ '}
                        {item.text}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* "We're done, write it down" modal */}
      {doneModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-6"
          role="dialog"
          aria-modal="true"
          onClick={() => setDoneModalOpen(false)}
        >
          <div className="aura-card w-full max-w-md p-6 space-y-4" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-display text-2xl font-normal">We’re done, write it down</h3>
            <p className="text-sm" style={{ color: 'var(--ink-muted)' }}>
              Ticked points will be saved to this session. Unsaid points move gently to your next session.
            </p>
            <textarea
              rows={4}
              value={sessionNotes}
              onChange={(e) => setSessionNotes(e.target.value)}
              placeholder="A few short notes on what came up or what you want to remember…"
              className="w-full rounded-xl border p-3 text-sm"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--ink)' }}
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDoneModalOpen(false)}
                className="min-h-[40px] px-4 rounded-xl border text-sm cursor-pointer"
                style={{ borderColor: 'var(--border)' }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveSession}
                className="min-h-[40px] px-5 rounded-xl text-sm font-medium cursor-pointer"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
              >
                Save session
              </button>
            </div>
          </div>
        </div>
      )}

      {/* My Story preview modal */}
      {previewScope && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-6"
          role="dialog"
          aria-modal="true"
          onClick={() => setPreviewScope(null)}
        >
          <div className="aura-card w-full max-w-lg p-6 space-y-4" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-display text-2xl font-normal">What the reader will see</h3>
            <div className="rounded-xl p-4 space-y-3 text-sm leading-relaxed" style={{ backgroundColor: 'var(--bg)' }}>
              {story.tags.length > 0 && (
                <p className="text-xs" style={{ color: 'var(--ink-subtle)' }}>
                  Themes: {story.tags.join(' · ')}
                </p>
              )}
              <p>{story.short || 'No short version written yet.'}</p>
              {previewScope === 'both' && story.fuller && <p>{story.fuller}</p>}
            </div>
            <p className="text-xs" style={{ color: 'var(--ink-subtle)' }}>
              Your private version is never included here.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPreviewScope(null)}
                className="min-h-[40px] px-4 rounded-xl border text-sm cursor-pointer"
                style={{ borderColor: 'var(--border)' }}
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  const payload = [
                    story.tags.length ? `Themes: ${story.tags.join(', ')}` : '',
                    story.short,
                    previewScope === 'both' ? story.fuller : '',
                  ]
                    .filter(Boolean)
                    .join('\n\n');
                  copyToClipboard(payload, 'Story copied safely (private note excluded).');
                  setPreviewScope(null);
                }}
                className="min-h-[40px] px-5 rounded-xl text-sm font-medium cursor-pointer"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
              >
                Copy this version
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
