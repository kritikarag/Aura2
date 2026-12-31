export type WorldId = 'morning_mist' | 'monsoon_courtyard' | 'river_dusk' | 'still_dusk';

export type TabId = 'today' | 'journal' | 'therapy' | 'learn' | 'wall';

export type MoodLevel = 'Heavy' | 'Low' | 'Okay' | 'Lighter' | 'Good';

export type EmotionFamily = 'Low' | 'Angry' | 'Scared' | 'Ashamed' | 'Alone' | 'Flat';

export interface NameItRecord {
  family: EmotionFamily;
  word: string;
  firstRating: number; // 1-10, hidden when picking second rating
  secondRating?: number; // 1-10
  stuckHint?: string;
}

export interface AuraReflection {
  hearing: string;
  anotherWay: string;
  notice: string;
  smallStep: string;
  pauseSuggested: boolean;
  createdAt: string;
}

export interface JournalEntry {
  id: string;
  title?: string;
  text: string;
  createdAt: string; // ISO
  updatedAt?: string;
  mood: MoodLevel;
  spoken?: boolean;
  aboutTherapy?: boolean;
  tellTherapist?: boolean;
  nameIt?: NameItRecord;
  bodySymptoms?: string[];
  reflection?: AuraReflection;
  isSample?: boolean;
}

export interface PausePlan {
  habitLabel?: string;
  triggers: string;
  bodySigns: string;
  actions: string[];
  scriptLine: string;
  returnTo: string;
}

export interface ToSayItem {
  id: string;
  text: string;
  entryId?: string;
  sayFirst?: boolean;
  ticked?: boolean;
}

export interface TherapySession {
  id: string;
  date: string; // ISO date string
  notes: string;
  discussed: string[];
}

export interface TherapyState {
  lastSessionDate?: string; // YYYY-MM-DD
  nextSessionDate?: string; // YYYY-MM-DDTHH:mm
  toSay: ToSayItem[];
  sessions: TherapySession[];
}

export interface MyStory {
  short: string;
  fuller: string;
  privateNote: string; // NEVER exported or shared
  tags: string[];
}

export interface QuestionnaireRecord {
  id: string;
  type: 'PHQ-9' | 'GAD-7';
  answers: number[];
  score: number;
  range: string;
  nextStep: string;
  selfHarmFlag: boolean;
  aiExplanation?: string;
  createdAt: string;
}

export interface BodyLogEntry {
  id: string;
  date: string; // YYYY-MM-DD
  symptoms: string[];
  otherNote?: string;
}

export interface AuraPreferences {
  onboardingDone: boolean;
  world: WorldId;
  keepScreenStill: boolean;
  soundOn: boolean;
  readingSuggestionsOn: boolean;
  contextNote: string; // "Things Aura should keep in mind"
  pinHash?: string; // Privacy screen only, NOT encryption
  starredCalmIds: string[];
  calmMoments: string[]; // ISO timestamps of completed calm practices
  dismissedReminders: string[];
  lastExportDate?: string;
  savedLearnItems?: SavedLearnItem[];
}

export interface AuraState {
  prefs: AuraPreferences;
  entries: JournalEntry[];
  pausePlan: PausePlan;
  therapy: TherapyState;
  story: MyStory;
  checkIns: QuestionnaireRecord[];
  bodyLogs: BodyLogEntry[];
}

export interface CalmExercise {
  id: string;
  group: 'Breathing' | 'Body and senses' | 'Imagery' | 'Thinking';
  title: string;
  summary: string;
  durationSec: number;
  usesImagery?: boolean;
  steps: string[];
  pacer?: {
    phases: { label: string; seconds: number; scale: number }[];
    cycles: number;
  };
}

export interface LearnIdea {
  id: string;
  title: string;
  explanation: string;
  promptQuestion: string;
  calmExerciseId?: string;
}

export interface LearnRead {
  id: string;
  topic: string;
  title: string;
  summary: string;
  body?: string[];
  tryTip?: string;
  source: string;
  sourceUrl?: string;
  image?: string;
  evidence: 'Strong evidence' | 'Promising, still being studied';
  keywords: string[];
}

export interface RecommendedBook {
  title: string;
  author: string;
  line: string;
  summary: string;
  whyItHelps: string;
  accentTone: string;
  isbn?: string;
  coverUrl?: string;
}

export interface SavedLearnItem {
  id: string;
  kind: 'read' | 'book' | 'guide';
  title: string;
  subtitle?: string;
  url?: string;
  refId?: string;
  savedAt: string;
}

export interface MythFactItem {
  id: string;
  myth: string;
  fact: string;
  source: string;
}
