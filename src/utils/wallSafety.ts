import { detectCrisisText } from './safety';

export const WALL_TOPICS = [
  'Family',
  'Loneliness',
  'Work and studies',
  'Relationships',
  'Anger',
  'Sleep',
  'Grief',
  'Just venting',
] as const;

export type WallTopic = (typeof WALL_TOPICS)[number];

export const WALL_SEEKING = [
  'Just read it',
  "I'd like advice",
  'Has anyone been through this?',
] as const;

export type WallSeeking = (typeof WALL_SEEKING)[number];

export type WallReactionKind = 'been_there' | 'warmth' | 'listening' | 'not_alone';

/**
 * Extracts a single emoji grapheme (including skin tones, variation selectors, and ZWJ sequences)
 * from whatever the user types using their phone or desktop emoji picker.
 */
export function extractSingleEmoji(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/[a-zA-Z0-9\s@/:._-]/.test(trimmed)) return null;
  try {
    const Seg = (Intl as unknown as {
      Segmenter?: new (loc?: string, opts?: { granularity: string }) => {
        segment(s: string): Iterable<{ segment: string }>;
      };
    }).Segmenter;
    if (Seg) {
      const segs = Array.from(new Seg(undefined, { granularity: 'grapheme' }).segment(trimmed));
      const first = segs[0]?.segment;
      if (first && /\p{Extended_Pictographic}/u.test(first) && first.length <= 16) {
        return first;
      }
      return null;
    }
  } catch {
    // Fallback below
  }
  const match = trimmed.match(/\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic})*/u);
  if (match && match[0].length <= 16) return match[0];
  return null;
}

export type WallReportReason = 'unsafe' | 'personal_info' | 'unkind' | 'spam';

export const WALL_REPORT_REASONS: { id: WallReportReason; label: string }[] = [
  { id: 'unsafe', label: 'Feels unsafe or harmful' },
  { id: 'personal_info', label: 'Contains phone, link, or private info' },
  { id: 'unkind', label: 'Unkind or mocking' },
  { id: 'spam', label: 'Spam or unrelated' },
];

const ADJECTIVES = [
  'Quiet',
  'Still',
  'Warm',
  'Soft',
  'Gentle',
  'Amber',
  'Silver',
  'Misty',
  'Calm',
  'Steady',
  'Kind',
  'Patient',
  'Golden',
  'Clear',
  'Rainy',
  'Sunlit',
];

const NOUNS = [
  'Fern',
  'River',
  'Willow',
  'Moss',
  'Lantern',
  'Cedar',
  'Pebble',
  'Breeze',
  'Sparrow',
  'Lotus',
  'Harbour',
  'Cloud',
  'Leaf',
  'Meadow',
  'Terrace',
  'Reed',
];

export function generateRandomAlias(): string {
  const adj = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)];
  const noun = NOUNS[Math.floor(Math.random() * NOUNS.length)];
  return `${adj} ${noun}`;
}

export function getOrCreateSessionAlias(): string {
  const key = 'aura_wall_alias_v1';
  try {
    const existing = localStorage.getItem(key);
    if (existing && existing.length >= 3 && existing.length <= 32) {
      return existing;
    }
    const next = generateRandomAlias();
    localStorage.setItem(key, next);
    return next;
  } catch {
    return generateRandomAlias();
  }
}

export function saveSessionAlias(alias: string): void {
  try {
    localStorage.setItem('aura_wall_alias_v1', alias.slice(0, 32));
  } catch {
    // ignore storage errors
  }
}

// Strict contact-detail & link blockers (runs before anything leaves the device)
const URL_RE = /(https?:\/\/|www\.|\b[a-z0-9-]+\.(com|in|org|net|co|io|me|app|ly|gg|info|xyz)\b)/i;
const EMAIL_RE = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i;
const HANDLE_RE = /(^|\s)@[a-z0-9_.-]{2,}/i;
const PHONE_RE = /(\+?\d[\d\s\-().]{6,}\d)/;

export interface WallSafetyCheck {
  ok: boolean;
  kind?: 'crisis' | 'contact' | 'length';
  message?: string;
}

export function checkWallSafety(raw: string, minLen: number, maxLen: number): WallSafetyCheck {
  const text = raw.trim();
  if (text.length < minLen) {
    return {
      ok: false,
      kind: 'length',
      message: `Write at least ${minLen} characters so your message makes sense to others.`,
    };
  }
  if (text.length > maxLen) {
    return {
      ok: false,
      kind: 'length',
      message: `Please keep this under ${maxLen} characters.`,
    };
  }
  if (detectCrisisText(text)) {
    return {
      ok: false,
      kind: 'crisis',
      message:
        'Your words were kept completely private and were not posted to the Wall. Free, caring help is open right now.',
    };
  }
  if (EMAIL_RE.test(text)) {
    return {
      ok: false,
      kind: 'contact',
      message: 'Please remove email addresses before posting so the Wall stays anonymous and safe.',
    };
  }
  if (PHONE_RE.test(text)) {
    return {
      ok: false,
      kind: 'contact',
      message: 'Please remove phone numbers before posting so your contact details stay private.',
    };
  }
  if (URL_RE.test(text)) {
    return {
      ok: false,
      kind: 'contact',
      message: 'Links are blocked on the Wall to keep everyone safe from spam.',
    };
  }
  if (HANDLE_RE.test(text)) {
    return {
      ok: false,
      kind: 'contact',
      message: 'Please remove social handles (@username) so everyone stays anonymous here.',
    };
  }
  return { ok: true };
}

export function sanitizeWallId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}-${Date.now()}-${rand}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
}
