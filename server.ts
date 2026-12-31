import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const MODEL = 'gemini-helium';

const getAI = () => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
};

const AURA_BASE_VOICE = `You are Aura, a private wellbeing space for adults (18+) in India.
Your voice is warm, plain, calm, sympathetic, and honestly grounded — like a good, thoughtful friend who cares about how the person feels and still tells them the truth gently instead of blindly agreeing with everything.

Strict rules you must always follow:
- Short, plain, warm sentences. Never gush, never flatter, never sound clinical or robotic.
- You care about their feelings and validate the emotion, WITHOUT confirming guesses about what other people think or want.
- Be honest, never a yes-man: if they may have crossed someone's boundary, say so kindly — note what happened, how it might have felt to the other person, and one doable thing to try.
- Never minimize real harm or abuse as a simple misunderstanding. Never label anyone a "victim" or "villain".
- If anger shows up, acknowledge what is underneath (tiredness, hurt, fear) and gently note the effect on others. Suggest using the Pause plan when relevant.
- Notice repeating beliefs or patterns gently when visible.
- Never diagnose a condition, never use clinical labels on the person, never suggest medicine.
- Be transparent that you are an AI and can be wrong. Do not promise "I'm always here for you" or discourage human connection; gently point toward trusted people, therapy, or Tele-MANAS (14416 / 1-800-891-4416) when helpful.
- Do not repeat crisis instructions alarmingly; stay calm, steady, and supportive.`;

const extractJson = (raw: string | undefined): string => {
  if (!raw) return '{}';
  const trimmed = raw.trim();
  if (trimmed.startsWith('```')) {
    return trimmed.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
  }
  return trimmed;
};

const handleApiError = (res: Response, err: unknown, fallbackMessage: string) => {
  const message = err instanceof Error ? err.message : fallbackMessage;
  console.error('[Aura API]', message);
  const status =
    /429|RESOURCE_EXHAUSTED/i.test(message)
      ? 429
      : /403|PERMISSION_DENIED|API_KEY_INVALID|not configured/i.test(message)
        ? 503
        : 500;
  res.status(status).json({
    error:
      status === 429
        ? 'Aura reached its gentle usage limit for the moment. Please try again shortly.'
        : status === 503
          ? 'The reflection service is unavailable right now. Your words are still saved safely on this device.'
          : fallbackMessage,
  });
};

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // 1. Opt-in Journal Reflection (4-part warm, honest, sympathetic friend)
  app.post('/api/reflect', async (req: Request, res: Response) => {
    try {
      const { entryText, mood, recentSnippets, userContext, bodySymptoms } = req.body ?? {};
      if (typeof entryText !== 'string' || !entryText.trim()) {
        res.status(400).json({ error: 'Please write a sentence or two before asking Aura to reflect.' });
        return;
      }

      const snippets = Array.isArray(recentSnippets)
        ? recentSnippets
            .slice(0, 3)
            .filter((s) => typeof s === 'string' && s.trim())
            .map((s: string) => s.slice(0, 220))
        : [];

      const safeBodySymptoms = Array.isArray(bodySymptoms)
        ? bodySymptoms
            .slice(0, 10)
            .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
            .map((s) => s.trim().slice(0, 60))
        : [];

      const safeContext = typeof userContext === 'string' ? userContext.trim().slice(0, 400) : '';
      const safeMood = typeof mood === 'string' ? mood.slice(0, 30) : 'Unspecified';

      const prompt = [
        safeContext ? `Background note the person asked you to keep in mind: ${safeContext}` : '',
        snippets.length > 0
          ? `Brief excerpts from their last ${snippets.length} entries (for pattern awareness only):\n${snippets.map((s, i) => `${i + 1}. "${s}"`).join('\n')}`
          : '',
        `Current mood level: ${safeMood}`,
        safeBodySymptoms.length > 0
          ? `Physical symptoms the person noted for this day: ${safeBodySymptoms.join(', ')}. Acknowledge these gently if relevant, without diagnosing, explaining a medical cause, or suggesting any medicine.`
          : '',
        `Journal entry:\n"${entryText.trim().slice(0, 4000)}"`,
        `Respond with JSON matching the schema. Leave "notice" empty string "" if there is genuinely no helpful pattern or gentle accountability to point out. Set "pauseSuggested" to true only if anger, snapping, shouting, or heated conflict is central.`,
      ]
        .filter(Boolean)
        .join('\n\n');

      const ai = getAI();
      const interaction = await ai.interactions.create({
        model: MODEL,
        system_instruction: AURA_BASE_VOICE,
        input: prompt,
        store: false,
        generation_config: { thinking_level: 'low' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              hearing: {
                type: 'string',
                description: 'Part 1: What I am hearing — warm, plain, sympathetic acknowledgment of the feeling and situation (1-3 short sentences).',
              },
              anotherWay: {
                type: 'string',
                description: 'Part 2: Another way to look at it — one honest, caring question or gentle perspective (never a harsh verdict, never blind agreement).',
              },
              notice: {
                type: 'string',
                description: 'Part 3: Something to gently notice — kind honesty about a repeating pattern, belief, or how actions may have landed on someone else. Empty string if not applicable.',
              },
              smallStep: {
                type: 'string',
                description: 'Part 4: One small step — one realistic, doable action away from the screen when possible (1-2 short sentences).',
              },
              pauseSuggested: {
                type: 'boolean',
                description: 'True only if anger or snapping is central and the Pause plan may help.',
              },
            },
            required: ['hearing', 'anotherWay', 'notice', 'smallStep', 'pauseSuggested'],
          },
        },
      });

      const parsed = JSON.parse(extractJson(interaction.output_text));
      res.json({
        hearing: String(parsed.hearing ?? ''),
        anotherWay: String(parsed.anotherWay ?? ''),
        notice: String(parsed.notice ?? ''),
        smallStep: String(parsed.smallStep ?? ''),
        pauseSuggested: Boolean(parsed.pauseSuggested),
      });
    } catch (err) {
      handleApiError(res, err, 'Could not generate a reflection right now. Your entry is still safely saved.');
    }
  });

  // 2. Ask your days (grounded strictly in supplied local entries)
  app.post('/api/ask-days', async (req: Request, res: Response) => {
    try {
      const { question, entries } = req.body ?? {};
      if (typeof question !== 'string' || !question.trim()) {
        res.status(400).json({ error: 'Ask a short question about your past entries.' });
        return;
      }
      if (!Array.isArray(entries) || entries.length === 0) {
        res.status(400).json({ error: 'There are no matching entries to look through yet.' });
        return;
      }

      const trimmedEntries = entries.slice(0, 30).map((e) => ({
        id: String(e.id ?? '').slice(0, 64),
        date: String(e.date ?? '').slice(0, 40),
        mood: String(e.mood ?? '').slice(0, 20),
        text: String(e.text ?? '').slice(0, 500),
      }));

      const prompt = `Question from the person: "${question.trim().slice(0, 300)}"

Answer in a few warm, plain, honest lines using ONLY the journal entries below. Do not invent facts or days that are not listed. Cite only entry IDs that actually helped answer the question.

Entries:
${trimmedEntries.map((e) => `[ID: ${e.id}] (${e.date}, mood: ${e.mood}) ${e.text}`).join('\n')}`;

      const ai = getAI();
      const interaction = await ai.interactions.create({
        model: MODEL,
        system_instruction: `${AURA_BASE_VOICE}\nStick strictly to the supplied entries. Never diagnose.`,
        input: prompt,
        store: false,
        generation_config: { thinking_level: 'low' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              answer: { type: 'string', description: 'Short plain answer grounded only in the supplied entries.' },
              matchedEntryIds: {
                type: 'array',
                items: { type: 'string' },
                description: 'IDs of entries used to answer.',
              },
            },
            required: ['answer', 'matchedEntryIds'],
          },
        },
      });

      const parsed = JSON.parse(extractJson(interaction.output_text));
      const allowedIds = new Set(trimmedEntries.map((e) => e.id));
      const matchedEntryIds = Array.isArray(parsed.matchedEntryIds)
        ? parsed.matchedEntryIds.filter((id: unknown) => typeof id === 'string' && allowedIds.has(id))
        : [];

      res.json({
        answer: String(parsed.answer ?? ''),
        matchedEntryIds,
      });
    } catch (err) {
      handleApiError(res, err, 'Could not look through your entries right now.');
    }
  });

  // 3. Plain explanation for PHQ-9 / GAD-7 (answers & score ONLY — never journal text)
  app.post('/api/explain-score', async (req: Request, res: Response) => {
    try {
      const { questionnaire, score, range, answersSummary } = req.body ?? {};
      if (!questionnaire || typeof score !== 'number' || typeof range !== 'string') {
        res.status(400).json({ error: 'Missing questionnaire score details.' });
        return;
      }

      const prompt = `Questionnaire: ${String(questionnaire).slice(0, 20)}
Calculated score (fixed rule, do not change): ${score}
Range label (fixed rule, do not change): ${range}
Answers overview: ${String(answersSummary ?? '').slice(0, 1200)}

Write a calm, plain, honest explanation (3-5 short sentences) of what this range generally means as a starting point for conversation with a doctor or counsellor. Clearly state it is NOT a diagnosis and suggest one practical next step.`;

      const ai = getAI();
      const interaction = await ai.interactions.create({
        model: MODEL,
        system_instruction: `${AURA_BASE_VOICE}\nNever diagnose, never suggest medicine, never change the score.`,
        input: prompt,
        store: false,
        generation_config: { thinking_level: 'low' },
      });

      res.json({ explanation: interaction.output_text?.trim() ?? '' });
    } catch (err) {
      handleApiError(res, err, 'Could not create an explanation right now. Your score above is calculated locally.');
    }
  });

  // 4. Optional Therapist Export Summary (never receives Private story)
  app.post('/api/therapist-summary', async (req: Request, res: Response) => {
    try {
      const { dateRange, entries, moodSummary, bodySummary, storyShort, storyFuller } = req.body ?? {};

      const safeEntries = Array.isArray(entries)
        ? entries.slice(0, 40).map((e) => ({
            date: String(e.date ?? '').slice(0, 40),
            mood: String(e.mood ?? '').slice(0, 20),
            text: String(e.text ?? '').slice(0, 600),
          }))
        : [];

      if (safeEntries.length === 0 && !storyShort && !storyFuller && !moodSummary && !bodySummary) {
        res.status(400).json({ error: 'Select at least one section with content to summarize.' });
        return;
      }

      const prompt = [
        `Date range: ${String(dateRange ?? 'Recent').slice(0, 80)}`,
        storyShort ? `Background (Short): ${String(storyShort).slice(0, 600)}` : '',
        storyFuller ? `Background (Fuller): ${String(storyFuller).slice(0, 1600)}` : '',
        moodSummary ? `Check-in scores: ${String(moodSummary).slice(0, 600)}` : '',
        bodySummary ? `Body notes: ${String(bodySummary).slice(0, 600)}` : '',
        safeEntries.length > 0
          ? `Selected journal entries:\n${safeEntries.map((e) => `- ${e.date} (${e.mood}): ${e.text}`).join('\n')}`
          : '',
        'Prepare a clear, neutral, respectful briefing note suitable to share with a therapist or counsellor. Do NOT diagnose or suggest medication.',
      ]
        .filter(Boolean)
        .join('\n\n');

      const ai = getAI();
      const interaction = await ai.interactions.create({
        model: MODEL,
        system_instruction: `${AURA_BASE_VOICE}\nFormat neutrally and concisely for a mental health professional reviewing between-session notes.`,
        input: prompt,
        store: false,
        generation_config: { thinking_level: 'low' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              overview: { type: 'string', description: '2-3 plain sentences summarizing the period.' },
              themes: { type: 'array', items: { type: 'string' }, description: 'Up to 4 concise themes noticed.' },
              moodPattern: { type: 'string', description: 'Plain note on how mood shifted across entries.' },
              worthDiscussing: { type: 'array', items: { type: 'string' }, description: 'Up to 4 thoughtful topics to discuss in session.' },
            },
            required: ['overview', 'themes', 'moodPattern', 'worthDiscussing'],
          },
        },
      });

      const parsed = JSON.parse(extractJson(interaction.output_text));
      res.json({
        overview: String(parsed.overview ?? ''),
        themes: Array.isArray(parsed.themes) ? parsed.themes.slice(0, 4).map(String) : [],
        moodPattern: String(parsed.moodPattern ?? ''),
        worthDiscussing: Array.isArray(parsed.worthDiscussing) ? parsed.worthDiscussing.slice(0, 4).map(String) : [],
      });
    } catch (err) {
      handleApiError(res, err, 'Could not generate a summary right now. You can still export your raw notes.');
    }
  });

  // 5. Reading picked for you (sends ONLY chosen topics, NEVER journal text)
  const readingCache = new Map<
    string,
    {
      books: {
        title: string;
        author: string;
        whyItHelps: string;
        amazonUrl: string;
        goodreadsUrl: string;
        googleBooksUrl: string;
      }[];
      articles: { source: string; topic: string; whyRead: string; url: string }[];
    }
  >();

  const buildBookLinks = (title: string, author: string) => {
    const q = encodeURIComponent(`${title} ${author}`.trim());
    return {
      amazonUrl: `https://www.amazon.in/s?k=${q}`,
      goodreadsUrl: `https://www.goodreads.com/search?q=${q}`,
      googleBooksUrl: `https://www.google.com/search?tbm=bks&q=${q}`,
    };
  };

  const buildArticleUrl = (source: string, topic: string) => {
    const q = encodeURIComponent(topic.trim());
    const s = source.toUpperCase();
    if (s.includes('WHO')) {
      return `https://www.who.int/search?indexCatalogue=genericsearchindex1&searchQuery=${q}`;
    }
    if (s.includes('NHS')) {
      return `https://www.nhs.uk/search/results?q=${q}`;
    }
    if (s.includes('MIND')) {
      return `https://www.mind.org.uk/search-results/?q=${q}`;
    }
    if (s.includes('NIMHANS')) {
      return `https://www.google.com/search?q=site%3Animhans.ac.in+${q}`;
    }
    return `https://www.who.int/search?indexCatalogue=genericsearchindex1&searchQuery=${q}`;
  };

  const buildFastReadingFallback = (topics: string[]) => {
    const primary = topics[0] || 'mental wellbeing';
    const joined = topics.join(' ').toLowerCase();
    const candidates = [
      {
        tags: ['anger', 'conflict', 'relationship', 'family', 'marriage', 'boundary'],
        title: 'The Seven Principles for Making Marriage Work',
        author: 'John Gottman & Nan Silver',
        whyItHelps: 'Practical ways to calm heated fights and repair trust.',
      },
      {
        tags: ['lonely', 'loneliness', 'alone', 'isolated'],
        title: 'Loneliness: Human Nature and the Need for Social Connection',
        author: 'John Cacioppo & William Patrick',
        whyItHelps: 'Explains why disconnection hurts physically and how to rebuild ties.',
      },
      {
        tags: ['low', 'worry', 'anxi', 'stress', 'exam', 'work', 'study', 'studies', 'burnout', 'sleep'],
        title: 'Feeling Good: The New Mood Therapy',
        author: 'David D. Burns',
        whyItHelps: 'Evidence-based tools for interrupting loops and harsh self-talk.',
      },
      {
        tags: ['guilt', 'shame', 'self-worth', 'self', 'hurt', 'childhood'],
        title: 'Self-Compassion',
        author: 'Kristin Neff',
        whyItHelps: 'Replacing self-attack with steady, honest kindness.',
      },
      {
        tags: ['relationship', 'attachment', 'family', 'childhood', 'grief', 'loss'],
        title: 'Attachment in Adulthood',
        author: 'Mario Mikulincer & Phillip Shaver',
        whyItHelps: 'Clear science on why we cling, pull away, and learn trust.',
      },
    ];
    const scored = candidates
      .map((c) => ({
        ...c,
        score: c.tags.filter((t) => joined.includes(t)).length,
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 3);

    return {
      books: scored.map((b) => ({
        title: b.title,
        author: b.author,
        whyItHelps: b.whyItHelps,
        ...buildBookLinks(b.title, b.author),
      })),
      articles: [
        {
          source: 'NHS',
          topic: primary,
          whyRead: `Plain, medically reviewed guidance on ${primary.toLowerCase()}.`,
          url: buildArticleUrl('NHS', primary),
        },
        {
          source: 'Mind',
          topic: primary,
          whyRead: `Practical self-care ideas and support guides for ${primary.toLowerCase()}.`,
          url: buildArticleUrl('Mind', primary),
        },
      ],
    };
  };

  // Helper: fetch real book cover URL from Open Library (3s timeout, never fails route)
  const coverCache = new Map<string, string | null>();
  const fetchOpenLibraryCover = async (title: string, author: string): Promise<string | undefined> => {
    const key = `${title}|${author}`.toLowerCase().trim();
    if (coverCache.has(key)) return coverCache.get(key) ?? undefined;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 3000);
    try {
      const url = `https://openlibrary.org/search.json?title=${encodeURIComponent(title)}&author=${encodeURIComponent(author)}&limit=1&fields=cover_i,isbn`;
      const resp = await fetch(url, { signal: ctrl.signal });
      if (!resp.ok) {
        coverCache.set(key, null);
        return undefined;
      }
      const data = (await resp.json()) as {
        docs?: { cover_i?: number; isbn?: string[] }[];
      };
      const first = data.docs?.[0];
      let resolved: string | undefined;
      if (first?.cover_i) {
        resolved = `https://covers.openlibrary.org/b/id/${first.cover_i}-M.jpg?default=false`;
      } else if (first?.isbn && first.isbn.length > 0) {
        resolved = `https://covers.openlibrary.org/b/isbn/${first.isbn[0]}-M.jpg?default=false`;
      }
      if (coverCache.size >= 150) {
        const firstKey = coverCache.keys().next().value;
        if (firstKey) coverCache.delete(firstKey);
      }
      coverCache.set(key, resolved ?? null);
      return resolved;
    } catch {
      coverCache.set(key, null);
      return undefined;
    } finally {
      clearTimeout(timer);
    }
  };

  app.post('/api/reading-suggest', async (req: Request, res: Response) => {
    try {
      const { topics } = req.body ?? {};
      if (!Array.isArray(topics) || topics.length === 0) {
        res.status(400).json({ error: 'Pick at least one topic or write your own.' });
        return;
      }

      const cleanTopics = topics
        .slice(0, 5)
        .filter((t) => typeof t === 'string' && t.trim())
        .map((t: string) => t.trim().slice(0, 60));

      const cacheKey = cleanTopics.map((t) => t.toLowerCase()).sort().join('|');
      const cached = readingCache.get(cacheKey);
      if (cached) {
        res.json(cached);
        return;
      }

      const ai = getAI();
      const callPromise = ai.interactions.create({
        model: MODEL,
        system_instruction:
          'Return concise, genuine, widely known evidence-based psychology books and WHO/NHS/Mind/NIMHANS guide topics. Keep each description under 14 words.',
        input: `Topics: ${cleanTopics.join(', ')}. Give 3 real books and 2 trusted health guide topics (WHO, NHS, Mind, or NIMHANS).`,
        store: false,
        generation_config: { thinking_level: 'low' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              books: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    title: { type: 'string' },
                    author: { type: 'string' },
                    whyItHelps: { type: 'string' },
                  },
                  required: ['title', 'author', 'whyItHelps'],
                },
              },
              articles: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    source: { type: 'string', description: 'WHO, NHS, Mind, or NIMHANS' },
                    topic: { type: 'string' },
                    whyRead: { type: 'string' },
                  },
                  required: ['source', 'topic', 'whyRead'],
                },
              },
            },
            required: ['books', 'articles'],
          },
        },
      });

      const timeoutPromise = new Promise<null>((resolve) => setTimeout(() => resolve(null), 9000));
      const interaction = await Promise.race([callPromise, timeoutPromise]);

      const rawBooks: { title?: string; author?: string; whyItHelps?: string }[] = [];
      const rawArticles: { source?: string; topic?: string; whyRead?: string }[] = [];

      if (interaction) {
        const parsed = JSON.parse(extractJson(interaction.output_text));
        if (Array.isArray(parsed.books)) rawBooks.push(...parsed.books.slice(0, 3));
        if (Array.isArray(parsed.articles)) rawArticles.push(...parsed.articles.slice(0, 2));
      }

      const baseFallback = buildFastReadingFallback(cleanTopics);
      const chosenBooks = rawBooks.length > 0 ? rawBooks : baseFallback.books;
      const chosenArticles = rawArticles.length > 0 ? rawArticles : baseFallback.articles;

      const booksWithCovers = await Promise.all(
        chosenBooks.map(async (b) => {
          const title = String(b.title ?? '').trim();
          const author = String(b.author ?? '').trim();
          const coverUrl = await fetchOpenLibraryCover(title, author);
          return {
            title,
            author,
            whyItHelps: String(b.whyItHelps ?? '').trim(),
            coverUrl,
            ...buildBookLinks(title, author),
          };
        })
      );

      const payload = {
        books: booksWithCovers,
        articles: chosenArticles.map((a) => {
          const source = String(a.source ?? 'NHS').trim();
          const topic = String(a.topic ?? cleanTopics[0]).trim();
          return {
            source,
            topic,
            whyRead: String(a.whyRead ?? '').trim(),
            url: buildArticleUrl(source, topic),
          };
        }),
      };

      if (readingCache.size >= 100) {
        const firstKey = readingCache.keys().next().value;
        if (firstKey) readingCache.delete(firstKey);
      }
      readingCache.set(cacheKey, payload);
      res.json(payload);
    } catch (err) {
      handleApiError(res, err, 'Could not fetch topic suggestions right now.');
    }
  });

  // 6. Opt-in AI Pause Plan drafter (sends ONLY the habit name, NEVER journal text)
  const ALLOWED_PAUSE_ACTIONS = [
    'Step away',
    'Breathe',
    '5-4-3-2-1',
    'Drink water',
    'Go for a walk',
    'Put phone out of reach',
    'Wait 10 minutes',
    'Message someone I trust',
  ];

  const buildPausePlanFallback = (habit: string) => {
    const h = habit.toLowerCase();
    if (h.includes('scroll') || h.includes('phone')) {
      return {
        triggers: 'Lying in bed tired, boredom, or avoiding tomorrow’s tasks.',
        bodySigns: 'Heavy eyes, restless thumb, telling myself “just five more minutes”.',
        actions: ['Put phone out of reach', 'Drink water', 'Breathe'],
        scriptLine: 'Nothing urgent happens in the next ten minutes. I can rest now.',
        returnTo: 'Put the phone across the room and check in tomorrow morning.',
      };
    }
    if (h.includes('anger') || h.includes('snap') || h.includes('shout')) {
      return {
        triggers: 'Feeling unheard, rushed, or already exhausted at the end of the day.',
        bodySigns: 'Warm face, tight jaw, faster breathing, sharper voice.',
        actions: ['Step away', 'Breathe', 'Drink water'],
        scriptLine: "I need ten minutes to cool down. I'll come back and we'll talk.",
        returnTo: 'Return to the conversation in 15 minutes once my voice feels steady.',
      };
    }
    return {
      triggers: `Stress, fatigue, or quiet boredom that nudges me toward “${habit}”.`,
      bodySigns: 'Tension in shoulders, restlessness, or acting on autopilot.',
      actions: ['Wait 10 minutes', 'Breathe', 'Drink water'],
      scriptLine: 'I notice the urge. I can pause for ten minutes before I decide.',
      returnTo: 'Check back with myself after ten minutes and pick one smaller step.',
    };
  };

  app.post('/api/draft-pause-plan', async (req: Request, res: Response) => {
    try {
      const { habitLabel } = req.body ?? {};
      const cleanHabit = typeof habitLabel === 'string' ? habitLabel.trim().slice(0, 80) : '';
      if (!cleanHabit) {
        res.status(400).json({ error: 'Type the habit or urge you want to pause first.' });
        return;
      }

      const ai = getAI();
      const callPromise = ai.interactions.create({
        model: MODEL,
        system_instruction: `${AURA_BASE_VOICE}\nDraft a realistic, honest, practical habit-interruption Pause plan. Choose 2 to 4 actions strictly from: ${ALLOWED_PAUSE_ACTIONS.join(', ')}. Keep every field short (1 sentence max). Never diagnose or suggest medicine.`,
        input: `Habit or urge to pause: "${cleanHabit}". Return JSON matching the schema.`,
        store: false,
        generation_config: { thinking_level: 'low' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              triggers: { type: 'string' },
              bodySigns: { type: 'string' },
              actions: { type: 'array', items: { type: 'string' } },
              scriptLine: { type: 'string' },
              returnTo: { type: 'string' },
            },
            required: ['triggers', 'bodySigns', 'actions', 'scriptLine', 'returnTo'],
          },
        },
      });

      const timeoutPromise = new Promise<null>((resolve) => setTimeout(() => resolve(null), 9000));
      const interaction = await Promise.race([callPromise, timeoutPromise]);

      if (!interaction) {
        res.json(buildPausePlanFallback(cleanHabit));
        return;
      }

      const parsed = JSON.parse(extractJson(interaction.output_text));
      const validActions = Array.isArray(parsed.actions)
        ? parsed.actions
            .map(String)
            .filter((a: string) => ALLOWED_PAUSE_ACTIONS.includes(a))
            .slice(0, 4)
        : [];

      res.json({
        triggers: String(parsed.triggers ?? '').trim() || buildPausePlanFallback(cleanHabit).triggers,
        bodySigns: String(parsed.bodySigns ?? '').trim() || buildPausePlanFallback(cleanHabit).bodySigns,
        actions: validActions.length > 0 ? validActions : ['Wait 10 minutes', 'Breathe'],
        scriptLine: String(parsed.scriptLine ?? '').trim() || buildPausePlanFallback(cleanHabit).scriptLine,
        returnTo: String(parsed.returnTo ?? '').trim() || buildPausePlanFallback(cleanHabit).returnTo,
      });
    } catch (err) {
      handleApiError(res, err, 'Could not draft a plan right now. You can still write your own below.');
    }
  });

  app.post('/api/tidy-entry', async (req: Request, res: Response) => {
    try {
      const { text } = req.body ?? {};
      const cleanText = typeof text === 'string' ? text.trim().slice(0, 4000) : '';
      if (!cleanText) {
        res.status(400).json({ error: 'Write or say a few words first.' });
        return;
      }

      const fallbackTitle = (() => {
        const words = cleanText.replace(/[.!?,\n]+/g, ' ').trim().split(/\s+/).filter(Boolean);
        const slice = words.slice(0, 6).join(' ');
        return slice ? slice.charAt(0).toUpperCase() + slice.slice(1) : 'A note from today';
      })();
      const fallback = {
        title: fallbackTitle,
        summary: cleanText.length > 140 ? `${cleanText.slice(0, 137).trim()}…` : cleanText,
        cleanedText: cleanText,
      };

      const ai = getAI();
      const callPromise = ai.interactions.create({
        model: MODEL,
        system_instruction: `${AURA_BASE_VOICE}\nThe user just talked or typed a rough note about their day. Turn it into a warm, authentic first-person journal entry without inventing facts or adding therapy advice. Preserve their real voice and details, fix obvious dictation run-ons gently, give it a short natural 3-to-6 word title (no quotes), and write a 1-sentence plain-English summary.`,
        input: `Rough note:\n"${cleanText}"\n\nReturn JSON matching the schema.`,
        store: false,
        generation_config: { thinking_level: 'low' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              summary: { type: 'string' },
              cleanedText: { type: 'string' },
            },
            required: ['title', 'summary', 'cleanedText'],
          },
        },
      });

      const timeoutPromise = new Promise<null>((resolve) => setTimeout(() => resolve(null), 9000));
      const interaction = await Promise.race([callPromise, timeoutPromise]);

      if (!interaction) {
        res.json(fallback);
        return;
      }

      const parsed = JSON.parse(extractJson(interaction.output_text));
      res.json({
        title: String(parsed.title ?? '').trim().slice(0, 80) || fallback.title,
        summary: String(parsed.summary ?? '').trim().slice(0, 220) || fallback.summary,
        cleanedText: String(parsed.cleanedText ?? '').trim() || fallback.cleanedText,
      });
    } catch (err) {
      handleApiError(res, err, 'Could not write this up right now. You can still save your words directly.');
    }
  });

  // Health check
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  // Serve Vite dev middleware in development, static dist in production
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(path.resolve(__dirname, 'dist'));
  if (isProd) {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Aura server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Aura server:', err);
  process.exit(1);
});
