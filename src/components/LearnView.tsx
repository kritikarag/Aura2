import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  ExternalLink,
  Search,
  Shuffle,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  DAILY_QUESTIONS,
  HELPLINES,
  LEARN_READS,
  LONGER_READ,
  MYTH_VS_FACT,
  READING_TOPICS,
  RECOMMENDED_BOOKS,
} from '../data/content';
import type { LearnRead, RecommendedBook, SavedLearnItem } from '../types';
import { speakText, stopSpeaking } from '../utils/audio';
import { BookCover } from './BookCover';

const ARTICLE_IMAGES = {
  connection: '/src/assets/images/learn_connection_1798744924065.jpg',
  mind: '/src/assets/images/learn_mind_1798744924043.jpg',
  body: '/src/assets/images/learn_body_1798744924086.jpg',
  kindness: '/src/assets/images/learn_kindness_1798744924219.jpg',
  attachment: '/src/assets/images/read_attachment_1798745122311.jpg',
  childhood: '/src/assets/images/read_childhood_1798745123980.jpg',
  naming: '/src/assets/images/read_naming_1798745123039.jpg',
  anger: '/src/assets/images/read_anger_1798745123587.jpg',
  arguments: '/src/assets/images/read_arguments_1798745123825.jpg',
  writing: '/src/assets/images/read_writing_1798745124905.jpg',
} as const;

const GUIDE_IMAGE_POOL: string[] = [
  ARTICLE_IMAGES.body,
  ARTICLE_IMAGES.naming,
  ARTICLE_IMAGES.arguments,
  ARTICLE_IMAGES.attachment,
  ARTICLE_IMAGES.kindness,
  ARTICLE_IMAGES.childhood,
  ARTICLE_IMAGES.anger,
  ARTICLE_IMAGES.connection,
  ARTICLE_IMAGES.mind,
  ARTICLE_IMAGES.writing,
];

function pickArticleImage(topic: string, index = 0): string {
  const t = topic.toLowerCase();
  if (/sleep|breath|body|nervous|panic/.test(t) && index === 0) return ARTICLE_IMAGES.body;
  if (/anger|snap|rage|cool/.test(t) && index === 0) return ARTICLE_IMAGES.anger;
  if (/child|parent|home|grow/.test(t) && index === 0) return ARTICLE_IMAGES.childhood;
  if (/attach|cling|pull away/.test(t) && index === 0) return ARTICLE_IMAGES.attachment;
  if (/fight|argument|conflict|marriage|partner/.test(t) && index === 0) return ARTICLE_IMAGES.arguments;
  if (/lone|friend|isolat|social/.test(t) && index === 0) return ARTICLE_IMAGES.connection;
  if (/guilt|shame|self|kind/.test(t) && index === 0) return ARTICLE_IMAGES.kindness;
  if (/writ|journal|name|word|feel/.test(t) && index === 0) return ARTICLE_IMAGES.writing;
  const hash = Array.from(t).reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
  return GUIDE_IMAGE_POOL[(hash + index * 3) % GUIDE_IMAGE_POOL.length];
}

interface LearnViewProps {
  savedItems: SavedLearnItem[];
  onToggleSave: (item: Omit<SavedLearnItem, 'savedAt'>) => void;
  onTryCalm?: (exerciseId: string) => void;
  onWriteInJournal: (promptText?: string) => void;
  onOpenHelp: () => void;
  onOpenWall?: () => void;
}

/** Deterministic daily offset so short reads, books, and the daily question gently rotate each day. */
function getDailyStartIndex(length: number, step = 3): number {
  const now = new Date();
  const dayNumber = Math.floor(
    Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86_400_000,
  );
  return ((dayNumber * step) % length + length) % length;
}

const TOPIC_SYNONYMS: Record<string, string[]> = {
  loneliness: ['alone', 'lonely', 'nobody', 'isolated', 'friends', 'unseen', 'connection'],
  worry: ['worry', 'anxious', 'overthinking', 'loop', 'sleep', 'night', 'breath', 'panic', 'stress'],
  'feeling low': ['rumination', 'overthinking', 'mood', 'heavy', 'shame', 'guilt', 'alone', 'self'],
  anger: ['anger', 'angry', 'snapped', 'shouted', 'fight', 'yell', 'argument', 'conflict'],
  relationships: ['relationship', 'partner', 'marriage', 'spouse', 'family', 'argument', 'attach', 'abandon', 'cling'],
  childhood: ['childhood', 'parents', 'home', 'grew up', 'neglect', 'pressure', 'attach'],
  guilt: ['guilt', 'shame', 'fault', 'mistake', 'sorry', 'kind'],
  sleep: ['sleep', 'night', 'tired', 'breath', 'overthinking', 'rumination'],
  burnout: ['stress', 'tired', 'breath', 'body', 'calm', 'rest', 'overthinking'],
  'self-worth': ['shame', 'guilt', 'self', 'kind', 'bad person', 'mistake'],
};

function expandTerms(topics: string[]): string[] {
  const terms = new Set<string>();
  for (const raw of topics) {
    const clean = raw.trim().toLowerCase();
    if (!clean) continue;
    terms.add(clean);
    for (const part of clean.split(/\s+/)) {
      if (part.length >= 3) terms.add(part);
    }
    const extra = TOPIC_SYNONYMS[clean];
    if (extra) extra.forEach((e) => terms.add(e));
  }
  return Array.from(terms);
}

function scoreReadMatch(read: LearnRead, terms: string[]): number {
  if (terms.length === 0) return 0;
  const hay = `${read.topic} ${read.title} ${read.summary} ${(read.keywords || []).join(' ')}`.toLowerCase();
  let score = 0;
  for (const term of terms) {
    if (read.topic.toLowerCase().includes(term)) score += 3;
    if ((read.keywords || []).some((k) => k.toLowerCase().includes(term) || term.includes(k.toLowerCase()))) score += 2;
    if (hay.includes(term)) score += 1;
  }
  return score;
}

function scoreBookMatch(book: RecommendedBook, terms: string[]): number {
  if (terms.length === 0) return 0;
  const hay = `${book.title} ${book.line} ${book.summary} ${book.whyItHelps}`.toLowerCase();
  let score = 0;
  for (const term of terms) {
    if (book.title.toLowerCase().includes(term)) score += 3;
    if (hay.includes(term)) score += 1;
  }
  return score;
}

export const LearnView: React.FC<LearnViewProps> = ({
  savedItems,
  onToggleSave,
  onWriteInJournal,
  onOpenWall,
}) => {
  const [longOpen, setLongOpen] = useState(false);
  const [showAllReads, setShowAllReads] = useState(false);
  const [showAllBooks, setShowAllBooks] = useState(false);
  const [selectedBook, setSelectedBook] = useState<RecommendedBook | null>(null);
  const [selectedRead, setSelectedRead] = useState<LearnRead | null>(null);
  const [revealedMyths, setRevealedMyths] = useState<Record<string, boolean>>({});
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [questionIdx, setQuestionIdx] = useState<number>(() =>
    getDailyStartIndex(DAILY_QUESTIONS.length, 1),
  );

  const [pickedTopics, setPickedTopics] = useState<string[]>([]);
  const [customTopic, setCustomTopic] = useState('');
  const [suggestLoading, setSuggestLoading] = useState(false);
  const [suggestErr, setSuggestErr] = useState('');
  const [suggestResult, setSuggestResult] = useState<{
    books: {
      title: string;
      author: string;
      whyItHelps: string;
      coverUrl?: string;
      amazonUrl?: string;
      goodreadsUrl?: string;
      googleBooksUrl?: string;
    }[];
    articles: { source: string; topic: string; whyRead: string; url?: string }[];
  } | null>(null);

  // Stop speech cleanly when unmounting Learn
  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

  const isSaved = (id: string) => savedItems.some((item) => item.id === id);

  const toggleListenRead = (read: LearnRead) => {
    if (speakingId === read.id) {
      stopSpeaking();
      setSpeakingId(null);
      return;
    }
    const paragraphs = read.body && read.body.length > 0 ? read.body : [read.summary];
    const script = [
      read.title,
      ...paragraphs,
      read.tryTip ? `One thing to try: ${read.tryTip}` : '',
    ]
      .filter(Boolean)
      .join('. ');
    const ok = speakText(script, () => setSpeakingId(null));
    if (ok) setSpeakingId(read.id);
  };

  const closeReadModal = () => {
    if (selectedRead && speakingId === selectedRead.id) {
      stopSpeaking();
      setSpeakingId(null);
    }
    setSelectedRead(null);
  };

  const activeTopics = useMemo(
    () => (customTopic.trim() ? [...pickedTopics, customTopic.trim()] : pickedTopics),
    [pickedTopics, customTopic],
  );
  const activeTerms = useMemo(() => expandTerms(activeTopics), [activeTopics]);
  const hasTopicFilter = activeTerms.length > 0;

  const rotatedReads = useMemo(() => {
    const start = getDailyStartIndex(LEARN_READS.length, 3);
    return [...LEARN_READS.slice(start), ...LEARN_READS.slice(0, start)];
  }, []);

  const matchedReads = useMemo(() => {
    if (!hasTopicFilter) return [];
    return LEARN_READS
      .map((read) => ({ read, score: scoreReadMatch(read, activeTerms) }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((x) => x.read);
  }, [hasTopicFilter, activeTerms]);

  const displayedReads = useMemo(() => {
    if (hasTopicFilter) {
      return matchedReads.length > 0 ? matchedReads : rotatedReads.slice(0, 3);
    }
    return showAllReads ? rotatedReads : rotatedReads.slice(0, 3);
  }, [hasTopicFilter, matchedReads, rotatedReads, showAllReads]);

  const rotatedBooks = useMemo(() => {
    const start = getDailyStartIndex(RECOMMENDED_BOOKS.length, 5);
    return [...RECOMMENDED_BOOKS.slice(start), ...RECOMMENDED_BOOKS.slice(0, start)];
  }, []);

  const orderedBooks = useMemo(() => {
    if (!hasTopicFilter) {
      const slice = showAllBooks ? rotatedBooks : rotatedBooks.slice(0, 5);
      return slice.map((book) => ({ book, matched: false }));
    }
    return RECOMMENDED_BOOKS
      .map((book) => ({ book, score: scoreBookMatch(book, activeTerms) }))
      .sort((a, b) => b.score - a.score)
      .map((x) => ({ book: x.book, matched: x.score > 0 }))
      .slice(0, showAllBooks ? RECOMMENDED_BOOKS.length : 5);
  }, [hasTopicFilter, activeTerms, rotatedBooks, showAllBooks]);

  const toggleTopic = (t: string) => {
    setPickedTopics((prev) => (prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t].slice(0, 4)));
  };

  const clearTopics = () => {
    setPickedTopics([]);
    setCustomTopic('');
    setSuggestErr('');
    setSuggestResult(null);
  };

  const handleSuggest = async () => {
    if (activeTopics.length === 0) return;
    setSuggestLoading(true);
    setSuggestErr('');
    try {
      const res = await fetch('/api/reading-suggest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topics: activeTopics }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not fetch suggestions right now.');
      setSuggestResult(data);
    } catch (err) {
      setSuggestErr(err instanceof Error ? err.message : 'Could not fetch suggestions.');
    } finally {
      setSuggestLoading(false);
    }
  };

  const openSavedItem = (item: SavedLearnItem) => {
    if (item.kind === 'read' && item.refId) {
      const found = LEARN_READS.find((r) => r.id === item.refId);
      if (found) setSelectedRead(found);
      return;
    }
    if (item.kind === 'book' && item.refId) {
      const found = RECOMMENDED_BOOKS.find((b) => b.title === item.refId);
      if (found) {
        setSelectedBook(found);
        return;
      }
    }
    if (item.url) {
      window.open(item.url, '_blank', 'noopener,noreferrer');
    }
  };

  const currentQuestion = DAILY_QUESTIONS[questionIdx % DAILY_QUESTIONS.length];

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-11">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="max-w-2xl space-y-2">
          <h1 className="font-display text-3xl sm:text-4xl font-normal">Learn</h1>
          <p className="text-sm sm:text-base" style={{ color: 'var(--ink-muted)' }}>
            Pick a topic for tailored books and guides, tap quick myth-vs-fact cards, listen to today’s reads, and bookmark what helps.
          </p>
        </div>
        {onOpenWall && (
          <button
            type="button"
            onClick={onOpenWall}
            className="min-h-[40px] px-4 rounded-xl border text-xs font-semibold cursor-pointer self-start sm:self-auto shrink-0 aura-btn-press"
            style={{
              borderColor: 'var(--accent)',
              backgroundColor: 'var(--accent-soft)',
              color: 'var(--accent)',
            }}
          >
            Visit The Wall →
          </button>
        )}
      </div>

      {/* Reading picked for you (top box) */}
      <section className="aura-card p-6 sm:p-8 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <h2 className="font-display text-2xl font-normal">Reading picked for you</h2>
            <p className="text-sm" style={{ color: 'var(--ink-muted)' }}>
              Tap a topic to filter reads below right away, or tap <strong>Suggest reading</strong> for tailored books and trusted guides. Only chosen topic words leave your phone.
            </p>
          </div>
          {(hasTopicFilter || suggestResult) && (
            <button
              type="button"
              onClick={clearTopics}
              className="min-h-[34px] px-3 rounded-xl border text-xs font-medium cursor-pointer shrink-0"
              style={{ borderColor: 'var(--border)', color: 'var(--ink-muted)' }}
            >
              Clear topic
            </button>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {READING_TOPICS.map((t) => {
            const active = pickedTopics.includes(t);
            return (
              <button
                key={t}
                type="button"
                onClick={() => toggleTopic(t)}
                className="min-h-[38px] px-3.5 rounded-xl border text-xs font-semibold cursor-pointer aura-btn-press"
                style={{
                  borderColor: active ? 'var(--sky)' : 'var(--border)',
                  backgroundColor: active ? 'var(--sky-soft)' : 'var(--bg)',
                  color: active ? 'var(--sky-ink)' : 'var(--ink-muted)',
                }}
              >
                {t}
              </button>
            );
          })}
        </div>
        <div className="flex flex-col sm:flex-row gap-2.5 max-w-xl">
          <input
            type="text"
            value={customTopic}
            onChange={(e) => setCustomTopic(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && activeTopics.length > 0 && !suggestLoading) {
                e.preventDefault();
                handleSuggest();
              }
            }}
            placeholder="Or type a topic (e.g., exam stress)"
            className="min-h-[42px] flex-1 rounded-xl border px-3.5 text-sm"
            style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--ink)' }}
          />
          <button
            type="button"
            onClick={handleSuggest}
            disabled={suggestLoading || activeTopics.length === 0}
            className="min-h-[42px] px-5 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-40 aura-btn-press"
            style={{ backgroundColor: 'var(--sky)', color: '#fff' }}
          >
            <Search className="h-4 w-4" />
            <span>{suggestLoading ? 'Finding…' : 'Suggest reading'}</span>
          </button>
        </div>
        {suggestErr && <p className="text-xs" style={{ color: 'var(--crisis-ink)' }}>{suggestErr}</p>}
        {suggestResult && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
            <div className="space-y-3">
              <p className="text-xs font-semibold" style={{ color: 'var(--ink-subtle)' }}>Books to look up</p>
              {suggestResult.books.map((b, i) => {
                const q = encodeURIComponent(`${b.title} ${b.author}`.trim());
                const amazon = b.amazonUrl || `https://www.amazon.in/s?k=${q}`;
                const goodreads = b.goodreadsUrl || `https://www.goodreads.com/search?q=${q}`;
                const googleBooks = b.googleBooksUrl || `https://www.google.com/search?tbm=bks&q=${q}`;
                const tones = ['#1c7c6a', '#4a72d4', '#d98a2b'];
                const saveId = `ai-book:${b.title.toLowerCase()}`;
                const saved = isSaved(saveId);
                return (
                  <div
                    key={i}
                    className="rounded-2xl border p-3.5 flex gap-3.5 items-start"
                    style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border-subtle)' }}
                  >
                    <BookCover
                      title={b.title}
                      author={b.author}
                      coverUrl={b.coverUrl}
                      accentTone={tones[i % tones.length]}
                      compact
                    />
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <a
                          href={googleBooks}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-medium text-sm hover:underline inline-flex items-center gap-1.5 min-w-0"
                          style={{ color: 'var(--ink)' }}
                        >
                          <span className="truncate">{b.title}</span>
                          <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-60" />
                        </a>
                        <button
                          type="button"
                          onClick={() =>
                            onToggleSave({
                              id: saveId,
                              kind: 'book',
                              title: b.title,
                              subtitle: `by ${b.author}`,
                              url: googleBooks,
                            })
                          }
                          aria-label={saved ? 'Remove bookmark' : 'Save book'}
                          className="p-1.5 rounded-lg cursor-pointer shrink-0"
                          style={{ color: saved ? 'var(--accent)' : 'var(--ink-subtle)' }}
                        >
                          <Bookmark className="h-4 w-4" fill={saved ? 'currentColor' : 'none'} />
                        </button>
                      </div>
                      <p className="text-xs" style={{ color: 'var(--ink-subtle)' }}>by {b.author}</p>
                      <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-muted)' }}>{b.whyItHelps}</p>
                      <div className="flex flex-wrap gap-2.5 pt-1 text-[11px] font-semibold">
                        <a href={amazon} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 inline-flex items-center gap-1" style={{ color: 'var(--accent)' }}>
                          Amazon.in <ExternalLink className="h-2.5 w-2.5" />
                        </a>
                        <a href={goodreads} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 inline-flex items-center gap-1" style={{ color: 'var(--accent)' }}>
                          Goodreads <ExternalLink className="h-2.5 w-2.5" />
                        </a>
                        <a href={googleBooks} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 inline-flex items-center gap-1" style={{ color: 'var(--accent)' }}>
                          Google Books <ExternalLink className="h-2.5 w-2.5" />
                        </a>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="space-y-3">
              <p className="text-xs font-semibold" style={{ color: 'var(--ink-subtle)' }}>Trusted health guides</p>
              {suggestResult.articles.map((a, i) => {
                const href =
                  a.url || `https://www.nhs.uk/search/results?q=${encodeURIComponent(a.topic)}`;
                const saveId = `guide:${a.source.toLowerCase()}:${a.topic.toLowerCase()}`;
                const saved = isSaved(saveId);
                return (
                  <div
                    key={i}
                    className="rounded-2xl border overflow-hidden flex items-stretch transition-colors hover:border-[var(--sky)] group"
                    style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border-subtle)' }}
                  >
                    <a
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex flex-1 gap-3.5 items-stretch min-w-0"
                    >
                      <div className="w-24 sm:w-28 shrink-0 overflow-hidden" style={{ backgroundColor: 'var(--sky-soft)' }}>
                        <img
                          src={pickArticleImage(a.topic, i)}
                          alt=""
                          loading="lazy"
                          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                      </div>
                      <div className="min-w-0 flex-1 py-3.5 pr-1 space-y-1.5">
                        <p className="font-medium text-sm flex items-start justify-between gap-2" style={{ color: 'var(--sky-ink)' }}>
                          <span>{a.source} · {a.topic}</span>
                          <ExternalLink className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                        </p>
                        <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-muted)' }}>{a.whyRead}</p>
                        <p className="text-[11px] font-semibold pt-0.5" style={{ color: 'var(--sky)' }}>
                          Open {a.source} guide
                        </p>
                      </div>
                    </a>
                    <button
                      type="button"
                      onClick={() =>
                        onToggleSave({
                          id: saveId,
                          kind: 'guide',
                          title: `${a.source} · ${a.topic}`,
                          subtitle: a.whyRead,
                          url: href,
                        })
                      }
                      aria-label={saved ? 'Remove bookmark' : 'Save guide'}
                      className="px-3 flex items-start pt-3.5 cursor-pointer shrink-0"
                      style={{ color: saved ? 'var(--sky)' : 'var(--ink-subtle)' }}
                    >
                      <Bookmark className="h-4 w-4" fill={saved ? 'currentColor' : 'none'} />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* Daily question spark */}
      <section
        className="rounded-3xl border p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-5"
        style={{
          backgroundColor: 'var(--amber-soft)',
          borderColor: 'color-mix(in srgb, var(--amber) 35%, transparent)',
        }}
      >
        <div className="space-y-1.5 max-w-2xl">
          <p className="text-xs font-semibold" style={{ color: 'var(--amber-ink)' }}>
            Today’s question
          </p>
          <h2 className="font-display text-xl sm:text-2xl font-normal leading-snug" style={{ color: 'var(--ink)' }}>
            {currentQuestion}
          </h2>
        </div>
        <div className="flex items-center gap-2 shrink-0 self-start sm:self-center">
          <button
            type="button"
            onClick={() => setQuestionIdx((i) => (i + 1) % DAILY_QUESTIONS.length)}
            className="min-h-[40px] px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer aura-btn-press"
            style={{
              backgroundColor: 'var(--surface)',
              borderColor: 'color-mix(in srgb, var(--amber) 40%, transparent)',
              color: 'var(--amber-ink)',
            }}
          >
            <Shuffle className="h-3.5 w-3.5" />
            <span>Another</span>
          </button>
          <button
            type="button"
            onClick={() => onWriteInJournal(currentQuestion)}
            className="min-h-[40px] px-4 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer aura-btn-press"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
          >
            <span>Answer in Journal</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </section>

      {/* Saved reading shelf (appears once user bookmarks anything) */}
      {savedItems.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="font-display text-2xl font-normal">Saved shelf</h2>
            <span className="text-xs tabular-nums" style={{ color: 'var(--ink-subtle)' }}>
              {savedItems.length} saved on this device
            </span>
          </div>
          <div className="flex flex-wrap gap-2.5">
            {savedItems.map((item) => (
              <div
                key={item.id}
                className="rounded-2xl border pl-3.5 pr-1.5 py-2 inline-flex items-center gap-2 max-w-full"
                style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
              >
                <button
                  type="button"
                  onClick={() => openSavedItem(item)}
                  className="text-left text-xs cursor-pointer truncate max-w-[230px] sm:max-w-[300px]"
                  style={{ color: 'var(--ink)' }}
                >
                  <span className="font-semibold" style={{ color: 'var(--accent)' }}>
                    {item.kind === 'read' ? 'Read' : item.kind === 'book' ? 'Book' : 'Guide'}
                  </span>
                  <span className="mx-1.5 opacity-40">·</span>
                  <span>{item.title}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onToggleSave(item)}
                  aria-label={`Remove ${item.title} from saved shelf`}
                  className="min-h-[28px] min-w-[28px] flex items-center justify-center rounded-lg cursor-pointer"
                  style={{ color: 'var(--ink-subtle)' }}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Short reads (rotates 3 daily, listen + bookmark buttons on every card) */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="space-y-1">
            <h2 className="font-display text-2xl font-normal">
              {hasTopicFilter && matchedReads.length > 0
                ? 'Short reads matching your topic'
                : showAllReads
                  ? 'All short reads'
                  : 'Today’s short reads'}
            </h2>
            <p className="text-sm" style={{ color: 'var(--ink-muted)' }}>
              {hasTopicFilter && matchedReads.length > 0
                ? `Showing ${matchedReads.length} curated note${matchedReads.length === 1 ? '' : 's'} for ${activeTopics.join(', ')}.`
                : hasTopicFilter && matchedReads.length === 0
                  ? 'No exact match in our 9 built-in notes — tap Suggest reading above for custom guides, or browse today’s picks below.'
                  : 'Rotates to a fresh trio each day — tap to read, listen aloud, or save for later.'}
            </p>
          </div>
          {!hasTopicFilter && (
            <button
              type="button"
              onClick={() => setShowAllReads((v) => !v)}
              className="min-h-[38px] px-3.5 rounded-xl border text-xs font-semibold cursor-pointer aura-btn-press"
              style={{ borderColor: 'var(--border)', color: 'var(--ink)' }}
            >
              {showAllReads ? 'Show today’s 3' : `Show all ${LEARN_READS.length}`}
            </button>
          )}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {displayedReads.map((read) => {
            const saveId = `read:${read.id}`;
            const saved = isSaved(saveId);
            const isSpeaking = speakingId === read.id;
            return (
              <div
                key={read.id}
                className="aura-card-interactive overflow-hidden flex flex-col justify-between group"
              >
                <button
                  type="button"
                  onClick={() => setSelectedRead(read)}
                  className="text-left cursor-pointer flex-1"
                >
                  <div className="aspect-[16/9] w-full overflow-hidden" style={{ backgroundColor: 'var(--accent-soft)' }}>
                    <img
                      src={read.image || pickArticleImage(read.topic)}
                      alt=""
                      loading="lazy"
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  </div>
                  <div className="p-5 pb-3 space-y-2">
                    <p className="text-xs" style={{ color: 'var(--ink-subtle)' }}>
                      {read.topic} · {read.evidence}
                    </p>
                    <h3 className="font-display text-lg font-normal leading-snug">{read.title}</h3>
                    <p className="text-sm leading-relaxed" style={{ color: 'var(--ink-muted)' }}>
                      {read.summary}
                    </p>
                  </div>
                </button>
                <div className="px-5 pb-4 pt-1 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedRead(read)}
                    className="text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    style={{ color: 'var(--accent)' }}
                  >
                    <span>Read full note</span>
                    <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                  </button>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => toggleListenRead(read)}
                      aria-label={isSpeaking ? 'Stop listening' : `Listen to ${read.title}`}
                      className="min-h-[34px] px-2.5 rounded-lg text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                      style={{
                        backgroundColor: isSpeaking ? 'var(--accent-soft)' : 'transparent',
                        color: isSpeaking ? 'var(--accent)' : 'var(--ink-muted)',
                      }}
                    >
                      {isSpeaking ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                      <span>{isSpeaking ? 'Stop' : 'Listen'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onToggleSave({
                          id: saveId,
                          kind: 'read',
                          title: read.title,
                          subtitle: read.topic,
                          refId: read.id,
                        })
                      }
                      aria-label={saved ? 'Remove bookmark' : 'Save short read'}
                      className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg cursor-pointer"
                      style={{ color: saved ? 'var(--accent)' : 'var(--ink-subtle)' }}
                    >
                      <Bookmark className="h-4 w-4" fill={saved ? 'currentColor' : 'none'} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Myth vs. fact quick taps */}
      <section className="space-y-4">
        <div className="space-y-1">
          <h2 className="font-display text-2xl font-normal">Myth vs. fact</h2>
          <p className="text-sm" style={{ color: 'var(--ink-muted)' }}>
            Common beliefs about feelings and stress — tap any card to check what research actually shows.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {MYTH_VS_FACT.map((item) => {
            const open = Boolean(revealedMyths[item.id]);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() =>
                  setRevealedMyths((prev) => ({ ...prev, [item.id]: !prev[item.id] }))
                }
                className="rounded-3xl border p-5 text-left transition-all duration-200 cursor-pointer flex flex-col justify-between gap-3 min-h-[162px] aura-btn-press"
                style={{
                  backgroundColor: open ? 'var(--accent-soft)' : 'var(--surface)',
                  borderColor: open
                    ? 'color-mix(in srgb, var(--accent) 40%, transparent)'
                    : 'var(--border)',
                }}
              >
                <div className="space-y-2">
                  <p
                    className="text-[11px] font-semibold uppercase tracking-wide"
                    style={{ color: open ? 'var(--accent)' : 'var(--coral)' }}
                  >
                    {open ? 'Fact' : 'Common myth'}
                  </p>
                  {open ? (
                    <p className="text-sm leading-relaxed" style={{ color: 'var(--ink)' }}>
                      {item.fact}
                    </p>
                  ) : (
                    <p className="font-display text-lg font-normal leading-snug" style={{ color: 'var(--ink)' }}>
                      {item.myth}
                    </p>
                  )}
                </div>
                <p className="text-[11px] font-medium" style={{ color: open ? 'var(--accent)' : 'var(--ink-subtle)' }}>
                  {open ? `Source: ${item.source} · Tap for myth` : 'Tap to check the evidence →'}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Recommended books (daily rotating shelf of 5 from 10 curated books) */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="space-y-1">
            <h2 className="font-display text-2xl font-normal">
              {hasTopicFilter ? 'Books matching your topic' : 'Books Aura recommends today'}
            </h2>
            <p className="text-sm" style={{ color: 'var(--ink-muted)' }}>
              {hasTopicFilter
                ? 'Closest matches for your topic appear first — tap any book for links.'
                : `Rotates daily across ${RECOMMENDED_BOOKS.length} curated books — tap any cover to see why it helps or save it.`}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowAllBooks((v) => !v)}
            className="min-h-[38px] px-3.5 rounded-xl border text-xs font-semibold cursor-pointer aura-btn-press"
            style={{ borderColor: 'var(--border)', color: 'var(--ink)' }}
          >
            {showAllBooks ? 'Show top 5' : `Show all ${RECOMMENDED_BOOKS.length}`}
          </button>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          {orderedBooks.map(({ book, matched }) => {
            const saveId = `book:${book.title.toLowerCase()}`;
            const saved = isSaved(saveId);
            return (
              <div key={book.title} className="group space-y-2.5 relative">
                <button
                  type="button"
                  onClick={() => setSelectedBook(book)}
                  className="text-left cursor-pointer w-full space-y-2.5"
                >
                  <div
                    className="transition-transform duration-200 group-hover:-translate-y-1 rounded-xl"
                    style={matched ? { boxShadow: '0 0 0 2px var(--sky)' } : undefined}
                  >
                    <BookCover
                      title={book.title}
                      author={book.author}
                      coverUrl={book.coverUrl}
                      accentTone={book.accentTone}
                    />
                  </div>
                  <div className="space-y-0.5 pr-6">
                    <p className="text-xs font-semibold leading-snug line-clamp-1" style={{ color: 'var(--ink)' }}>
                      {book.title}
                    </p>
                    <p className="text-xs leading-snug" style={{ color: 'var(--ink-muted)' }}>
                      {book.line}
                    </p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onToggleSave({
                      id: saveId,
                      kind: 'book',
                      title: book.title,
                      subtitle: book.author,
                      refId: book.title,
                    })
                  }
                  aria-label={saved ? 'Remove bookmark' : `Save ${book.title}`}
                  className="absolute bottom-0 right-0 p-1 rounded-lg cursor-pointer"
                  style={{ color: saved ? 'var(--accent)' : 'var(--ink-subtle)' }}
                >
                  <Bookmark className="h-3.5 w-3.5" fill={saved ? 'currentColor' : 'none'} />
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Longer read */}
      <section className="aura-card overflow-hidden">
        <div className="grid grid-cols-1 md:grid-cols-[260px_1fr]">
          <div className="aspect-[16/9] md:aspect-auto md:min-h-[168px] overflow-hidden" style={{ backgroundColor: 'var(--sky-soft)' }}>
            <img
              src={ARTICLE_IMAGES.writing}
              alt=""
              loading="lazy"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="p-6 sm:p-8 space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <div className="space-y-1">
                <p className="text-xs" style={{ color: 'var(--ink-subtle)' }}>
                  Longer read · {LONGER_READ.readTime} · {LONGER_READ.evidence}
                </p>
                <h2 className="font-display text-2xl font-normal">{LONGER_READ.title}</h2>
              </div>
              <button
                type="button"
                onClick={() => setLongOpen((v) => !v)}
                className="min-h-[40px] px-4 rounded-xl border text-xs font-semibold cursor-pointer aura-btn-press"
                style={{ borderColor: 'var(--border)', color: 'var(--ink)' }}
              >
                {longOpen ? 'Close' : 'Read now'}
              </button>
            </div>
            {longOpen && (
              <div className="space-y-4 max-w-3xl text-sm sm:text-base leading-relaxed pt-2" style={{ color: 'var(--ink-muted)' }}>
                {LONGER_READ.paragraphs.map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
                <p className="text-xs pt-2" style={{ color: 'var(--ink-subtle)' }}>
                  Source: {LONGER_READ.source}
                </p>
              </div>
            )}
          </div>
        </div>
      </section>

      <div className="text-xs flex flex-wrap items-center gap-x-4 gap-y-1 tabular-nums" style={{ color: 'var(--ink-muted)' }}>
        {HELPLINES.map((h) => (
          <span key={h.name}><strong>{h.name}:</strong> {h.numbers.join(' or ')}</span>
        ))}
      </div>

      {/* Full Short Read Modal (with Listen + Bookmark) */}
      {selectedRead && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 sm:p-6 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          onClick={closeReadModal}
        >
          <div
            className="aura-card w-full max-w-lg overflow-hidden my-auto max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative aspect-[16/9] w-full overflow-hidden" style={{ backgroundColor: 'var(--accent-soft)' }}>
              <img
                src={selectedRead.image || pickArticleImage(selectedRead.topic)}
                alt=""
                className="w-full h-full object-cover"
              />
              <button
                type="button"
                onClick={closeReadModal}
                aria-label="Close article"
                className="absolute top-3 right-3 min-h-[38px] min-w-[38px] flex items-center justify-center rounded-full bg-white/90 text-slate-800 border border-black/10 shadow-sm cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-6 sm:p-7 space-y-5">
              <div className="space-y-3">
                <div className="space-y-1">
                  <p className="text-xs font-medium" style={{ color: 'var(--accent)' }}>
                    {selectedRead.topic} · {selectedRead.evidence}
                  </p>
                  <h3 className="font-display text-2xl font-normal leading-snug">{selectedRead.title}</h3>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => toggleListenRead(selectedRead)}
                    className="min-h-[36px] px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    style={{
                      borderColor: speakingId === selectedRead.id ? 'var(--accent)' : 'var(--border)',
                      backgroundColor: speakingId === selectedRead.id ? 'var(--accent-soft)' : 'var(--bg)',
                      color: speakingId === selectedRead.id ? 'var(--accent)' : 'var(--ink)',
                    }}
                  >
                    {speakingId === selectedRead.id ? (
                      <VolumeX className="h-3.5 w-3.5" />
                    ) : (
                      <Volume2 className="h-3.5 w-3.5" />
                    )}
                    <span>{speakingId === selectedRead.id ? 'Stop listening' : 'Listen aloud'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onToggleSave({
                        id: `read:${selectedRead.id}`,
                        kind: 'read',
                        title: selectedRead.title,
                        subtitle: selectedRead.topic,
                        refId: selectedRead.id,
                      })
                    }
                    className="min-h-[36px] px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    style={{
                      borderColor: isSaved(`read:${selectedRead.id}`) ? 'var(--accent)' : 'var(--border)',
                      backgroundColor: isSaved(`read:${selectedRead.id}`) ? 'var(--accent-soft)' : 'var(--bg)',
                      color: isSaved(`read:${selectedRead.id}`) ? 'var(--accent)' : 'var(--ink-muted)',
                    }}
                  >
                    <Bookmark
                      className="h-3.5 w-3.5"
                      fill={isSaved(`read:${selectedRead.id}`) ? 'currentColor' : 'none'}
                    />
                    <span>{isSaved(`read:${selectedRead.id}`) ? 'Saved' : 'Save for later'}</span>
                  </button>
                </div>
              </div>

              <div className="space-y-3 text-sm sm:text-[15px] leading-relaxed" style={{ color: 'var(--ink)' }}>
                {(selectedRead.body && selectedRead.body.length > 0
                  ? selectedRead.body
                  : [selectedRead.summary]
                ).map((para, i) => (
                  <p key={i}>{para}</p>
                ))}
              </div>

              {selectedRead.tryTip && (
                <div
                  className="rounded-2xl p-4 space-y-1 text-sm"
                  style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--ink)' }}
                >
                  <p className="text-xs font-semibold" style={{ color: 'var(--accent)' }}>
                    One thing to try
                  </p>
                  <p className="leading-relaxed">{selectedRead.tryTip}</p>
                </div>
              )}

              <div
                className="pt-3 border-t flex flex-wrap items-center justify-between gap-3 text-xs"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--ink-subtle)' }}
              >
                <span className="max-w-xs">Source: {selectedRead.source}</span>
                {selectedRead.sourceUrl && (
                  <a
                    href={selectedRead.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold inline-flex items-center gap-1 underline underline-offset-2"
                    style={{ color: 'var(--sky)' }}
                  >
                    Open research <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={closeReadModal}
                  className="min-h-[40px] px-4 rounded-xl border text-xs cursor-pointer"
                  style={{ borderColor: 'var(--border)', color: 'var(--ink-muted)' }}
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const title = selectedRead.title;
                    closeReadModal();
                    onWriteInJournal(`Thinking about: ${title}`);
                  }}
                  className="min-h-[40px] px-4 rounded-xl text-xs font-semibold cursor-pointer aura-btn-press"
                  style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
                >
                  Does this feel familiar? Write about it
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Book modal (with Bookmark) */}
      {selectedBook && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-6"
          role="dialog"
          aria-modal="true"
          onClick={() => setSelectedBook(null)}
        >
          <div className="aura-card w-full max-w-md p-6 space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3.5 min-w-0">
                <BookCover
                  title={selectedBook.title}
                  author={selectedBook.author}
                  coverUrl={selectedBook.coverUrl}
                  accentTone={selectedBook.accentTone}
                  compact
                />
                <div className="min-w-0 space-y-0.5">
                  <h3 className="font-display text-xl sm:text-2xl font-normal leading-snug">{selectedBook.title}</h3>
                  <p className="text-sm" style={{ color: 'var(--ink-muted)' }}>{selectedBook.author}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedBook(null)}
                className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-full border cursor-pointer shrink-0"
                style={{ borderColor: 'var(--border)' }}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-sm leading-relaxed">{selectedBook.summary}</p>
            <p className="text-sm leading-relaxed" style={{ color: 'var(--ink-muted)' }}>{selectedBook.whyItHelps}</p>
            <div className="flex flex-wrap gap-2 pt-2">
              <button
                type="button"
                onClick={() =>
                  onToggleSave({
                    id: `book:${selectedBook.title.toLowerCase()}`,
                    kind: 'book',
                    title: selectedBook.title,
                    subtitle: selectedBook.author,
                    refId: selectedBook.title,
                  })
                }
                className="min-h-[38px] px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                style={{
                  borderColor: isSaved(`book:${selectedBook.title.toLowerCase()}`) ? 'var(--accent)' : 'var(--border)',
                  backgroundColor: isSaved(`book:${selectedBook.title.toLowerCase()}`) ? 'var(--accent-soft)' : 'var(--bg)',
                  color: isSaved(`book:${selectedBook.title.toLowerCase()}`) ? 'var(--accent)' : 'var(--ink-muted)',
                }}
              >
                <Bookmark
                  className="h-3.5 w-3.5"
                  fill={isSaved(`book:${selectedBook.title.toLowerCase()}`) ? 'currentColor' : 'none'}
                />
                <span>{isSaved(`book:${selectedBook.title.toLowerCase()}`) ? 'Saved' : 'Save'}</span>
              </button>
              {[
                { label: 'Amazon.in', url: `https://www.amazon.in/s?k=${encodeURIComponent(selectedBook.title + ' ' + selectedBook.author)}` },
                { label: 'Goodreads', url: `https://www.goodreads.com/search?q=${encodeURIComponent(selectedBook.title)}` },
                { label: 'Google Books', url: `https://books.google.co.in/books?q=${encodeURIComponent(selectedBook.title + ' ' + selectedBook.author)}` },
              ].map((l) => (
                <a
                  key={l.label}
                  href={l.url}
                  target="_blank"
                  rel="noreferrer"
                  className="min-h-[38px] px-3.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5"
                  style={{ borderColor: 'var(--border)', color: 'var(--ink)' }}
                >
                  <span>{l.label}</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
