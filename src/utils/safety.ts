import type { BodyLogEntry, LearnRead } from '../types';
import { LEARN_READS } from '../data/content';

// Fixed, deterministic local crisis detection — never decided by AI.
const CRISIS_PATTERNS = [
  /\bkill\s+myself\b/i,
  /\bend\s+my\s+life\b/i,
  /\bwant\s+to\s+die\b/i,
  /\bbetter\s+off\s+dead\b/i,
  /\bsuicid(e|al)\b/i,
  /\bself[\s-]?harm\b/i,
  /\bhurt\s+myself\b/i,
  /\bcut\s+myself\b/i,
  /\bno\s+reason\s+to\s+live\b/i,
  /\bend\s+it\s+all\b/i,
  /\bcan'?t\s+go\s+on\s+living\b/i,
];

export function detectCrisisText(text: string): boolean {
  if (!text || text.trim().length < 4) return false;
  return CRISIS_PATTERNS.some((re) => re.test(text));
}

// Gentle warning when sharing a single entry that seems to name other people
const COMMON_RELATIONSHIP_OR_NAME_HINTS =
  /\b(my\s+(?:mom|mother|dad|father|husband|wife|brother|sister|boss|manager|partner|friend|colleague|aunt|uncle|cousin|in-laws))\b/i;

export function detectPossibleNames(text: string): boolean {
  if (!text.trim()) return false;
  if (COMMON_RELATIONSHIP_OR_NAME_HINTS.test(text)) return true;
  // Capitalized words inside a sentence (excluding start of sentence and "I")
  const midSentenceCaps = text.match(/(?<=[a-z,;:—–-]\s+)[A-Z][a-z]{2,}/g);
  const ignored = new Set(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday', 'January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December', 'India', 'Aura', 'Therapy', 'English', 'Hindi']);
  return Boolean(midSentenceCaps?.some((w) => !ignored.has(w)));
}

// Fixed, deterministic local reading match (silent when mood is Heavy or crisis)
export function matchLocalReading(text: string, mood: string): LearnRead | null {
  if (mood === 'Heavy' || detectCrisisText(text) || text.trim().length < 20) return null;
  const lower = text.toLowerCase();
  let best: { read: LearnRead; hits: number } | null = null;
  for (const read of LEARN_READS) {
    const hits = read.keywords.filter((kw) => lower.includes(kw)).length;
    if (hits > 0 && (!best || hits > best.hits)) {
      best = { read, hits };
    }
  }
  return best?.read ?? null;
}

// Official PHQ-9 fixed scoring rules (0-27)
export function scorePHQ9(answers: number[]) {
  const score = answers.reduce((sum, n) => sum + (Number.isFinite(n) ? n : 0), 0);
  const selfHarmFlag = (answers[8] ?? 0) >= 1;
  let range = 'Minimal';
  let nextStep = 'Keep noticing how you feel and stick with rest and connection that works for you.';
  if (score >= 20) {
    range = 'Severe';
    nextStep = 'Reaching out to a doctor, mental health professional, or Tele-MANAS (14416) is strongly worth doing soon.';
  } else if (score >= 15) {
    range = 'Moderately severe';
    nextStep = 'Sharing this summary with a doctor or trained counsellor can help you plan real support.';
  } else if (score >= 10) {
    range = 'Moderate';
    nextStep = 'Consider booking a conversation with a trained counsellor or doctor to talk through these two weeks.';
  } else if (score >= 5) {
    range = 'Mild';
    nextStep = 'Worth keeping an eye on and checking again in two weeks, or mentioning to someone you trust.';
  }
  return { score, range, nextStep, selfHarmFlag };
}

// Official GAD-7 fixed scoring rules (0-21)
export function scoreGAD7(answers: number[]) {
  const score = answers.reduce((sum, n) => sum + (Number.isFinite(n) ? n : 0), 0);
  let range = 'Minimal';
  let nextStep = 'Worry seems relatively light right now. Keep the calming routines that support you.';
  if (score >= 15) {
    range = 'Severe';
    nextStep = 'Speaking with a doctor or trained counsellor soon — or calling Tele-MANAS (14416) — can bring real relief.';
  } else if (score >= 10) {
    range = 'Moderate';
    nextStep = 'Consider bringing this score to a counsellor or doctor to explore what would help ease the load.';
  } else if (score >= 5) {
    range = 'Mild';
    nextStep = 'Notice what keeps worry going, use your settling practices, and check again in two weeks.';
  }
  return { score, range, nextStep, selfHarmFlag: false };
}

// Body check-in 14-day pattern counter
export function analyzeBodyLogs(logs: BodyLogEntry[]) {
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - 14);
  const cutoffStr = cutoff.toISOString().slice(0, 10);

  const counts = new Map<string, Set<string>>();
  for (const log of logs) {
    if (log.date < cutoffStr) continue;
    for (const s of log.symptoms) {
      if (!counts.has(s)) counts.set(s, new Set());
      counts.get(s)!.add(log.date);
    }
  }

  return Array.from(counts.entries())
    .map(([symptom, dates]) => ({
      symptom,
      days: dates.size,
      worthShowingDoctor: dates.size >= 7,
    }))
    .sort((a, b) => b.days - a.days);
}
