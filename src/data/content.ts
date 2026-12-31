import type {
  AuraState,
  CalmExercise,
  EmotionFamily,
  LearnIdea,
  LearnRead,
  MoodLevel,
  MythFactItem,
  RecommendedBook,
  WorldId,
} from '../types';

export interface WorldMeta {
  id: WorldId;
  name: string;
  description: string;
  image: string;
  fallbackGradient: string;
  isDark: boolean;
  themeColor: string;
}

export const WORLDS: WorldMeta[] = [
  {
    id: 'morning_mist',
    name: 'Morning Mist',
    description: 'Cool pale stone and distant hills.',
    image: '/src/assets/images/world_morning_mist_1798742602990.jpg',
    fallbackGradient: 'linear-gradient(160deg, #e7ecea 0%, #c8d5d0 100%)',
    isDark: false,
    themeColor: '#f3f5f4',
  },
  {
    id: 'monsoon_courtyard',
    name: 'Monsoon Courtyard',
    description: 'Soft overcast stone and quiet rain.',
    image: '/src/assets/images/world_monsoon_courtyard_1798742604506.jpg',
    fallbackGradient: 'linear-gradient(160deg, #dde5e3 0%, #b5c7c2 100%)',
    isDark: false,
    themeColor: '#ebefee',
  },
  {
    id: 'river_dusk',
    name: 'River Dusk',
    description: 'Deep slate twilight for quiet nights.',
    image: '/src/assets/images/world_river_dusk_1798742603669.jpg',
    fallbackGradient: 'linear-gradient(160deg, #1b2738 0%, #0f1620 100%)',
    isDark: true,
    themeColor: '#121820',
  },
  {
    id: 'still_dusk',
    name: 'Still Dusk',
    description: 'Low-glare stone plaster and soft linen.',
    image: '/src/assets/images/world_still_dusk_1798742603815.jpg',
    fallbackGradient: 'linear-gradient(160deg, #e8e3d9 0%, #cec5b5 100%)',
    isDark: false,
    themeColor: '#efece6',
  },
];

export const MOODS: { level: MoodLevel; label: string; hint: string }[] = [
  { level: 'Heavy', label: 'Heavy', hint: 'Hard to carry right now' },
  { level: 'Low', label: 'Low', hint: 'Tired, flat, or down' },
  { level: 'Okay', label: 'Okay', hint: 'Steady enough' },
  { level: 'Lighter', label: 'Lighter', hint: 'A bit more room to breathe' },
  { level: 'Good', label: 'Good', hint: 'Calm or genuinely well' },
];

export const JOURNAL_PROMPTS: string[] = [
  "What's weighing on you most right now?",
  "What's the story you're telling yourself about this? Is there another way to read it?",
  "What's one small thing that felt okay today?",
  'What would you say to a friend who wrote this?',
  'Where did you feel it in your body today?',
  "What do you need right now that you're not getting?",
];

export const EMOTION_FAMILIES: Record<EmotionFamily, string[]> = {
  Low: ['Drained', 'Hopeless', 'Sad', 'Heavy-hearted', 'Discouraged', 'Grieving'],
  Angry: ['Irritated', 'Frustrated', 'Resentful', 'On edge', 'Hurt underneath', 'Snap-ready'],
  Scared: ['Worried', 'Overwhelmed', 'Uneasy', 'Stuck in dread', 'Tense', 'Uncertain'],
  Ashamed: ['Guilty', 'Embarrassed', 'Self-critical', 'Small', 'Regretful', 'Exposed'],
  Alone: ['Left out', 'Unseen', 'Misunderstood', 'Rejected', 'Missing someone', 'Disconnected'],
  Flat: ['Numb', 'Foggy', 'Checked out', 'Indifferent', 'Empty', 'Tired of trying'],
};

export const STORY_TAGS: string[] = [
  'Family pressure',
  'Emotional neglect',
  'Leaving a relationship',
  'Betrayal',
  'Loneliness',
  'Burnout',
  'Guilt about boundaries',
  'Grief',
];

export const BODY_SYMPTOMS: string[] = [
  'Sleeping badly',
  'Low appetite',
  'Low energy',
  'Headaches',
  'Stomach upset',
];

export const BODY_RED_FLAGS: string[] = [
  'Chest pain, tightness, or trouble breathing',
  'Sudden dizziness, fainting, or confusion',
  'Severe or worsening pain that stops you moving',
  'High fever or unable to keep fluids down',
];

export const PAUSE_HABIT_EXAMPLES: string[] = [
  'Snapping in anger',
  'Late-night scrolling',
  'Shutting down or withdrawing',
  'Overthinking loops',
  'Avoiding hard tasks',
  'Skipping meals when stressed',
];

export const PAUSE_ACTION_SUGGESTIONS: string[] = [
  'Step away',
  'Breathe',
  '5-4-3-2-1',
  'Drink water',
  'Go for a walk',
  'Put phone out of reach',
  'Wait 10 minutes',
  'Message someone I trust',
];

export const CALM_EXERCISES: CalmExercise[] = [
  {
    id: 'long-exhale',
    group: 'Breathing',
    title: 'Long-exhale breath',
    summary: 'In for 4, out for 6. The longer out-breath helps the body settle.',
    durationSec: 60,
    steps: [
      'Sit or lie down with your shoulders dropped.',
      'Breathe in slowly through your nose for 4 counts.',
      'Let the breath leave softly for 6 counts.',
      'Repeat 6 quiet rounds at your own pace.',
    ],
    pacer: {
      phases: [
        { label: 'Breathe in', seconds: 4, scale: 1.12 },
        { label: 'Breathe out', seconds: 6, scale: 0.78 },
      ],
      cycles: 6,
    },
  },
  {
    id: 'box-breathing',
    group: 'Breathing',
    title: 'Box breathing',
    summary: 'In, hold, out, hold, for 4 counts each.',
    durationSec: 64,
    steps: [
      'Breathe in gently for 4 counts.',
      'Pause softly for 4 counts.',
      'Breathe out smoothly for 4 counts.',
      'Rest empty for 4 counts before the next breath.',
    ],
    pacer: {
      phases: [
        { label: 'Breathe in', seconds: 4, scale: 1.12 },
        { label: 'Hold gently', seconds: 4, scale: 1.12 },
        { label: 'Breathe out', seconds: 4, scale: 0.78 },
        { label: 'Rest', seconds: 4, scale: 0.78 },
      ],
      cycles: 4,
    },
  },
  {
    id: 'double-sigh',
    group: 'Breathing',
    title: 'The double sigh',
    summary: 'Two short breaths in through the nose, then one long slow breath out.',
    durationSec: 54,
    steps: [
      'Take one comfortable breath in through your nose.',
      'Add a quick second sip of air at the top.',
      'Release everything in one long, unhurried exhale.',
      'Stop any time you feel lightheaded.',
    ],
    pacer: {
      phases: [
        { label: 'In', seconds: 2, scale: 1.0 },
        { label: 'Small top-up', seconds: 1, scale: 1.15 },
        { label: 'Long sigh out', seconds: 6, scale: 0.75 },
      ],
      cycles: 6,
    },
  },
  {
    id: '5-4-3-2-1',
    group: 'Body and senses',
    title: '5-4-3-2-1',
    summary: 'Notice things you can see, touch, hear, smell and taste.',
    durationSec: 90,
    steps: [
      'Name 5 ordinary things you can see around you right now.',
      'Touch 4 different textures near your hands or feet.',
      'Listen for 3 quiet sounds close by or in the distance.',
      'Notice 2 subtle scents in the air.',
      'Notice 1 taste in your mouth, or take a small sip of water.',
    ],
  },
  {
    id: 'tense-release',
    group: 'Body and senses',
    title: 'Tense and release',
    summary: 'Squeeze one part of the body, then let go. Covers hands, shoulders, face, stomach and legs.',
    durationSec: 90,
    steps: [
      'Hands: curl both fists gently for 4 seconds, then open and drop them.',
      'Shoulders: lift them slightly toward your ears, then let them fall heavy.',
      'Face: soften your jaw and forehead after a brief gentle squeeze.',
      'Stomach: tighten lightly for 4 seconds, then exhale and release.',
      'Legs & feet: press your feet gently into the floor, then relax them completely.',
    ],
  },
  {
    id: 'butterfly-hug',
    group: 'Body and senses',
    title: 'Butterfly hug',
    summary: 'Cross your arms and tap slowly, left and right.',
    durationSec: 60,
    steps: [
      'Cross your arms gently over your chest so fingertips rest near your collarbones.',
      'Tap softly, left then right, at the slow speed of a calm walk.',
      'Keep your jaw loose and breathe naturally.',
      'Pause whenever you feel ready to lower your hands.',
    ],
  },
  {
    id: 'hand-on-heart',
    group: 'Body and senses',
    title: 'Hand on heart',
    summary: 'Gentle touch and a few kind words to yourself.',
    durationSec: 60,
    steps: [
      'Rest one hand warmly on the centre of your chest or your shoulder.',
      'Notice the weight and warmth of your own hand.',
      'Say quietly to yourself: "This is hard right now. I am not the only person who feels this."',
      'Stay for three slow, ordinary breaths.',
    ],
  },
  {
    id: 'look-around',
    group: 'Body and senses',
    title: 'Look around slowly',
    summary: 'Let your eyes show your body where you are. Find five colours, something round, something soft.',
    durationSec: 60,
    steps: [
      'Turn your head slowly from left to right, without rushing.',
      'Notice five different colours in the room.',
      'Spot one round shape near you.',
      'Notice one soft texture and one steady surface holding you.',
    ],
  },
  {
    id: 'leaves-stream',
    group: 'Imagery',
    title: 'Leaves on a stream',
    summary: 'Place each thought on a leaf and watch it float away.',
    durationSec: 90,
    usesImagery: true,
    steps: [
      'Picture a slow, quiet stream moving gently past you.',
      'Each time a thought arrives, place it lightly on a leaf.',
      'Watch it drift out of sight without pushing it or arguing with it.',
      'If you get pulled into the thought, simply return to the water.',
    ],
  },
  {
    id: 'calm-place',
    group: 'Imagery',
    title: 'A calm place',
    summary: 'Picture a real or made-up place where you feel at ease.',
    durationSec: 90,
    usesImagery: true,
    steps: [
      'Think of a place — real or imagined — where nothing is asked of you.',
      'Notice the light, the temperature of the air, and one quiet sound there.',
      'Rest your attention on how it feels to simply sit there for a minute.',
      'Remember you can step back into this quiet room whenever you want.',
    ],
  },
  {
    id: 'just-watch',
    group: 'Imagery',
    title: 'Just watch',
    summary: 'A slow moving scene and a few gentle words. Nothing to do.',
    durationSec: 60,
    usesImagery: true,
    steps: [
      'You do not have to fix anything right now.',
      'Let your eyes rest gently on the scene in front of you.',
      'Notice your breath moving in and out on its own.',
      'When the minute ends, leave slowly.',
    ],
  },
  {
    id: 'count-back-7',
    group: 'Thinking',
    title: 'Count back by 7',
    summary: 'Gives a racing mind one simple task.',
    durationSec: 60,
    steps: [
      'Start at 100 and gently subtract 7: 93, 86, 79…',
      'If you lose your place, just pick a number and keep going.',
      'The point is not speed or getting it right — it is giving busy thoughts a calm rail.',
    ],
  },
  {
    id: 'worry-later',
    group: 'Thinking',
    title: 'Worry later',
    summary: 'Write the worry down and choose a time to return to it.',
    durationSec: 60,
    steps: [
      'Write the worry in one short plain sentence.',
      'Pick a real time to revisit it: this evening, tomorrow morning, or the weekend.',
      'For now, set it down outside your head and return to what is right in front of you.',
    ],
  },
];

export const PHQ9_QUESTIONS: string[] = [
  'Little interest or pleasure in doing things',
  'Feeling down, depressed, or hopeless',
  'Trouble falling or staying asleep, or sleeping too much',
  'Feeling tired or having little energy',
  'Poor appetite or overeating',
  'Feeling bad about yourself — or that you are a failure or have let yourself or your family down',
  'Trouble concentrating on things, such as reading the newspaper or watching television',
  'Moving or speaking so slowly that other people could have noticed? Or the opposite — being so fidgety or restless that you have been moving around a lot more than usual',
  'Thoughts that you would be better off dead or of hurting yourself in some way',
];

export const GAD7_QUESTIONS: string[] = [
  'Feeling nervous, anxious, or on edge',
  'Not being able to stop or control worrying',
  'Worrying too much about different things',
  'Trouble relaxing',
  'Being so restless that it is hard to sit still',
  'Becoming easily annoyed or irritable',
  'Feeling afraid, as if something awful might happen',
];

export const CHECKIN_OPTIONS = [
  { value: 0, label: 'Not at all' },
  { value: 1, label: 'Several days' },
  { value: 2, label: 'More than half the days' },
  { value: 3, label: 'Nearly every day' },
];

export const LEARN_IDEAS: LearnIdea[] = [
  {
    id: 'longer-out-breath',
    title: 'A longer out-breath',
    explanation: 'Extending your exhale slightly longer than your inhale signals the body’s settling system to ease off.',
    promptQuestion: 'What happens in your shoulders after just three slow out-breaths?',
    calmExerciseId: 'long-exhale',
  },
  {
    id: 'two-breaths-sigh',
    title: 'Two breaths in, one long sigh',
    explanation: 'A quick second sip of air helps expand tiny air sacs in the lungs, followed by a steady release that brings down tension quickly.',
    promptQuestion: 'When during your day does tension sneak up fastest?',
    calmExerciseId: 'double-sigh',
  },
  {
    id: 'tighten-let-go',
    title: 'Tighten, then let go',
    explanation: 'Often we do not notice how tightly we hold our jaw or shoulders until we contrast gentle tension with release.',
    promptQuestion: 'Which part of your body carries stress first?',
    calmExerciseId: 'tense-release',
  },
  {
    id: 'naming-feeling',
    title: 'Naming a feeling can soften it',
    explanation: 'Putting an exact word to a heavy feeling engages thinking regions gently, often turning a vague cloud into something manageable.',
    promptQuestion: 'If you replaced "bad" with a more exact word today, what would it be?',
  },
  {
    id: 'water-birdsong',
    title: 'Water and birdsong',
    explanation: 'Soft, predictable natural sounds give an alert nervous system quiet cues that there is no immediate danger.',
    promptQuestion: 'What ordinary sound makes your room feel quieter?',
    calmExerciseId: 'just-watch',
  },
  {
    id: 'rumination-vs-solving',
    title: "Going over it again isn't the same as solving",
    explanation: 'Replaying a conversation feels productive, but once it stops bringing new facts, it usually deepens fatigue and distress.',
    promptQuestion: 'Is this thought showing you a real next step, or just spinning?',
    calmExerciseId: 'worry-later',
  },
];

export const LEARN_READS: LearnRead[] = [
  {
    id: 'attachment',
    topic: 'Attachment',
    title: 'Why some of us hold on tight and some of us pull away',
    summary: 'Early experiences teach our nervous system different ways to stay safe in closeness — reaching harder when scared, or shutting down to protect ourselves. These patterns can shift with honest awareness and steady relationships.',
    body: [
      'When closeness felt unpredictable growing up, the brain learns fast rules about survival. Some people stay alert to every shift in tone and reach harder to keep connection close; others learn that needing anyone feels risky, so they pull back and handle everything alone.',
      'Neither pattern is a permanent label or a personal flaw. Both started as sensible ways to stay safe. What helps most in adulthood is noticing the moment your alarm goes off — before texting ten times or shutting down — and naming what you actually need in plain words.',
      'Over time, steady relationships (partners, close friends, or a good therapist) teach your nervous system that closeness does not always mean getting hurt or losing yourself.',
    ],
    tryTip: 'Next time you feel the urge to chase or pull away, pause for one minute and write: “What am I scared will happen right now?”',
    source: 'Bowlby & Ainsworth attachment research; Mikulincer & Shaver (2016)',
    sourceUrl: 'https://scholar.google.com/scholar?q=Mikulincer+Shaver+2016+Attachment+in+Adulthood',
    evidence: 'Strong evidence',
    keywords: ['relationship', 'pull away', 'cling', 'family', 'partner', 'abandon'],
    image: '/src/assets/images/read_attachment_1798745122311.jpg',
  },
  {
    id: 'childhood',
    topic: 'Childhood',
    title: 'Childhood experiences echo into adult health',
    summary: 'Growing up with constant tension, neglect, or unpredictability keeps stress responses switched on longer. Recognising those roots explains why today feels loud — without locking you into who you have to be.',
    body: [
      'Large public health studies found that growing up around chronic stress, emotional neglect, or family instability shapes how sensitive our threat system becomes later in life. Your body can react like an emergency is happening even during ordinary adult disagreements.',
      'Knowing the roots is meant to explain, not excuse. It helps you stop calling yourself “too sensitive” or “broken” — and at the same time lets you take honest responsibility for how you show up today.',
      'Change tends to happen slowly through everyday stability: safer boundaries, regular sleep, honest reflection, and relationships where you do not have to earn basic kindness.',
    ],
    tryTip: 'Ask yourself gently: “Is this reaction only about today, or does it remind me of something much older?”',
    source: 'Felitti et al., CDC-Kaiser ACE Study (1998)',
    sourceUrl: 'https://www.cdc.gov/aces/about/index.html',
    evidence: 'Strong evidence',
    keywords: ['childhood', 'parents', 'home', 'grew up', 'neglect', 'pressure'],
    image: '/src/assets/images/read_childhood_1798745123980.jpg',
  },
  {
    id: 'rumination',
    topic: 'Mood and thoughts',
    title: "Going over it again isn't the same as solving",
    summary: 'Research calls repetitive mental looping "rumination". Stepping out briefly — writing one honest line, moving your body, or postponing worry — works better than trying to think your way out at midnight.',
    body: [
      'Problem-solving moves toward an answer or a concrete next step. Rumination feels productive because your mind is busy, yet it actually keeps replaying the same hurt or worst-case scenario without changing anything.',
      'Late at night, when the brain is tired, problems genuinely feel larger and harder to fix. Trying to solve a whole relationship or career question in bed usually drains sleep without bringing clarity.',
      'Interrupting the loop briefly — splashing cold water, stepping outside, or writing the worry down for tomorrow morning — helps your brain shift back out of spinning mode.',
    ],
    tryTip: 'If you have replayed the same thought for 10 minutes with no new step, park it using “Worry later” in Calm.',
    source: 'Nolen-Hoeksema (2008), Perspectives on Psychological Science',
    sourceUrl: 'https://scholar.google.com/scholar?q=Nolen-Hoeksema+2008+Rethinking+Rumination',
    evidence: 'Strong evidence',
    keywords: ['overthinking', 'loop', 'replay', 'sleep', 'night', 'worry', 'tired'],
    image: '/src/assets/images/learn_mind_1798744924043.jpg',
  },
  {
    id: 'affect-labeling',
    topic: 'Mood and thoughts',
    title: 'Naming a feeling can soften it',
    summary: 'Studies show that putting a feeling into specific words (like "left out" instead of "awful") can slightly reduce alarm activity in the brain and help you choose what to do next.',
    body: [
      'When you only think “I feel terrible”, everything blends into one heavy cloud. Narrowing it down to an exact word — like “unseen”, “resentful”, “exhausted”, or “embarrassed” — separates you from the feeling just enough to look at it clearly.',
      'Brain-imaging research calls this affect labeling. Putting a precise name on a distressing emotion tends to slightly calm the brain’s alarm response — not by making the problem vanish, but by turning down the volume.',
      'Notice that Aura skips this step for good feelings, since over-analyzing joy can sometimes flatten it.',
    ],
    tryTip: 'Try the interactive “Name it” wheel inside your Journal composer the next time something feels fuzzy and heavy.',
    source: 'Lieberman et al. (2007), Psychological Science',
    sourceUrl: 'https://scholar.google.com/scholar?q=Lieberman+2007+Putting+feelings+into+words',
    evidence: 'Promising, still being studied',
    keywords: ['feeling', 'emotion', 'name', 'words', 'confused', 'heavy'],
    image: '/src/assets/images/read_naming_1798745123039.jpg',
  },
  {
    id: 'loneliness',
    topic: 'Loneliness',
    title: 'Loneliness affects the body, not just the mood',
    summary: 'Being lonely is a human signal like thirst — not a personal flaw. Long-term isolation disrupts sleep and raises baseline stress, which is why even small, real human contact matters.',
    body: [
      'You can feel deeply lonely in a crowded house or busy city. Loneliness is not about the number of people around you — it is about whether you feel genuinely seen and understood.',
      'Because humans evolved to stay safer in groups, prolonged isolation keeps the body slightly braced. That shows up in lighter sleep, lower energy, and sharper worry.',
      'An app or AI can help you put thoughts into words, but it cannot replace real people. Small, low-pressure moments — a five-minute voice note to one friend, sitting in a café, or joining a shared interest group — count more than people expect.',
    ],
    tryTip: 'Send one low-stakes message to a real person today — no deep talk required, just “Thinking of you, how’s your week?”',
    source: 'Holt-Lunstad et al. (2015), Perspectives on Psychological Science',
    sourceUrl: 'https://scholar.google.com/scholar?q=Holt-Lunstad+2015+Loneliness+and+Social+Isolation',
    evidence: 'Strong evidence',
    keywords: ['alone', 'lonely', 'nobody', 'isolated', 'unseen', 'friends'],
    image: '/src/assets/images/learn_connection_1798744924065.jpg',
  },
  {
    id: 'anger-venting',
    topic: 'Anger',
    title: 'Letting anger out can keep it going',
    summary: 'Venting by shouting or hitting things tends to keep heart rate and agitation high rather than clearing it out. Stepping away, cooling down the body, and returning later leads to better outcomes for everyone.',
    body: [
      'Popular advice used to claim that anger needs to be “blown off” like steam. A huge review of over 150 studies found the opposite: yelling, punching pillows, or rehearsing rage tends to keep physical arousal high and train the brain to snap faster next time.',
      'Cooling activities — stepping out of the room, slower exhales, drinking water, taking a brisk walk — actually lower the physiological spike so you can address what hurt without damaging trust.',
      'Calming down does not mean pretending you are not upset. It means coming back to say what mattered clearly, firmly, and without cruelty.',
    ],
    tryTip: 'Set up your “Pause plan” while you are calm so you already have a sentence ready before heat rises.',
    source: 'Kjærvik & Bushman (2024), Clinical Psychology Review',
    sourceUrl: 'https://scholar.google.com/scholar?q=Kjaervik+Bushman+2024+meta-analytic+review+anger+management',
    evidence: 'Strong evidence',
    keywords: ['anger', 'angry', 'shouted', 'snapped', 'fight', 'yell', 'furious'],
    image: '/src/assets/images/read_anger_1798745123587.jpg',
  },
  {
    id: 'self-kindness',
    topic: 'Self-kindness',
    title: "Being kind to yourself isn't letting yourself off the hook",
    summary: 'Self-compassion paired with honesty helps people take responsibility for mistakes without collapsing into shame. Harsh self-attack usually makes people hide or shut down instead of changing.',
    body: [
      'Many people avoid self-kindness because they worry it will make them lazy or selfish. Research suggests the opposite: shame (“I am a terrible person”) pushes people to defend, lie, or shut down, while guilt paired with kindness (“I messed up, and I can repair it”) makes genuine change much more likely.',
      'Being a fair, honest friend to yourself means holding two truths at once: your pain is real, AND you are still capable of apologising, setting better limits, and doing better tomorrow.',
    ],
    tryTip: 'After a mistake, write one honest line about what you want to repair — without adding a cruel label to yourself.',
    source: 'Neff (2011); Breines & Chen (2012), Personality and Social Psychology Bulletin',
    sourceUrl: 'https://scholar.google.com/scholar?q=Breines+Chen+2012+Self-compassion+increases+self-improvement+motivation',
    evidence: 'Promising, still being studied',
    keywords: ['guilt', 'shame', 'fault', 'mistake', 'bad person', 'sorry'],
    image: '/src/assets/images/learn_kindness_1798744924219.jpg',
  },
  {
    id: 'slow-breathing',
    topic: 'Body and nervous system',
    title: 'Why slow breathing calms you down',
    summary: 'Slower breathing with longer exhales gently increases vagal tone, helping lower heart rate within a minute or two. It does not erase a problem, but it gives your thinking mind steadier footing.',
    body: [
      'When you inhale, your heart rate speeds up slightly; when you exhale slowly, it slows down. Deliberately making your out-breath longer than your in-breath nudges the nervous system toward a calmer resting state.',
      'Studies comparing short daily breath practices found that the “double sigh” (two quick inhales through the nose, one long slow exhale through the mouth) was especially quick at easing day-to-day tension.',
      'Think of it like resetting the thermostat slightly before a hard conversation or before trying to sleep.',
    ],
    tryTip: 'Try 60 seconds of “Long-exhale breath” or “The double sigh” inside Calm before replying to a tense message.',
    source: 'Balban et al. (2023), Cell Reports Medicine',
    sourceUrl: 'https://scholar.google.com/scholar?q=Balban+2023+Brief+structured+respiration+practices',
    evidence: 'Promising, still being studied',
    keywords: ['breath', 'anxious', 'panic', 'chest', 'heart', 'calm', 'stress'],
    image: '/src/assets/images/learn_body_1798744924086.jpg',
  },
  {
    id: 'arguments',
    topic: 'Relationships',
    title: 'In arguments, how you fight matters more than whether you fight',
    summary: 'Couples and families who stay respectful during disagreement — pausing when flooded, owning their part, avoiding contempt — repair far more reliably than those who pretend nothing is wrong.',
    body: [
      'Disagreement is normal in any honest relationship. Decades of observational research found that what wears bonds down most isn’t having conflicts — it is how they are handled: harsh starts, eye-rolling contempt, stonewalling, and refusing to repair afterward.',
      'When pulse rates spike above normal, the brain stops listening well. Taking a genuine 20-minute break (and actually coming back at the agreed time) prevents words you cannot take back.',
      'Owning even a small piece of your part (“I got sharp when I felt unheard”) often lowers the temperature faster than proving who was right.',
    ],
    tryTip: 'Agree on one simple reset phrase with someone close: “I need twenty minutes to cool off, and I will come back to talk.”',
    source: 'Gottman Institute longitudinal relationship research',
    sourceUrl: 'https://www.gottman.com/about/research/',
    evidence: 'Strong evidence',
    keywords: ['argument', 'fight', 'partner', 'marriage', 'spouse', 'family', 'conflict'],
    image: '/src/assets/images/read_arguments_1798745123825.jpg',
  },
];

export const LONGER_READ = {
  title: 'Why writing about pain can help',
  readTime: '5 min read',
  source: 'James Pennebaker expressive writing research (1986–2018)',
  evidence: 'Strong evidence' as const,
  paragraphs: [
    'Holding an unspoken worry inside takes quiet energy all day long. When thoughts stay solely in your head, they tend to jump around in fragments — sounding louder, more urgent, and more permanent than they really are.',
    'Expressive writing research, started in the 1980s and replicated across dozens of settings, suggests that spending even a few unpolished minutes putting difficult experiences into plain words helps organize them. You do not need good grammar or insight. One honest sentence counts.',
    'Two details matter: first, write only for yourself, without worrying how it sounds. Second, notice if writing right in the middle of raw distress makes you feel more flooded rather than steadier — that is when settling the body first (a slow breath, water, looking around) works better.',
    'Over time, writing also builds a record you can actually trust. On a hard evening, it is easy to believe you have always felt this way. Seeing last month’s entry reminds you honestly that feelings move, and that you have found your way through difficult days before.',
  ],
};

export const RECOMMENDED_BOOKS: RecommendedBook[] = [
  {
    title: 'Attachment in Adulthood',
    author: 'Mario Mikulincer & Phillip R. Shaver',
    line: 'How close relationships shape safety, conflict, and healing.',
    summary: 'A grounded, research-rich look at how adult attachment styles play out in love, conflict, and emotional recovery.',
    whyItHelps: 'Useful if you want real science rather than simplified social-media quizzes about attachment.',
    accentTone: '#1c7c6a',
    isbn: '9781462525546',
    coverUrl: 'https://covers.openlibrary.org/b/isbn/9781462525546-M.jpg?default=false',
  },
  {
    title: 'Self-Compassion',
    author: 'Kristin Neff',
    line: 'Treating yourself fairly without dodging honest responsibility.',
    summary: 'Distinguishes warmth and accountability from self-pity or constant harsh criticism.',
    whyItHelps: 'Helpful when guilt or shame keeps pulling you back from making steady changes.',
    accentTone: '#d98a2b',
    isbn: '9780061733529',
    coverUrl: 'https://covers.openlibrary.org/b/isbn/9780061733529-M.jpg?default=false',
  },
  {
    title: 'Feeling Good',
    author: 'David D. Burns',
    line: 'Practical tools for checking harsh, automatic thought patterns.',
    summary: 'A classic cognitive therapy workbook introducing clear ways to question unhelpful thinking habits.',
    whyItHelps: 'Good for people who like structured, written exercises alongside journaling.',
    accentTone: '#4a72d4',
    isbn: '9780380810338',
    coverUrl: 'https://covers.openlibrary.org/b/isbn/9780380810338-M.jpg?default=false',
  },
  {
    title: 'Loneliness',
    author: 'John T. Cacioppo & William Patrick',
    line: 'Why being alone hurts the body, and how connection repairs it.',
    summary: 'Explains loneliness as a biological signal rather than a defect, backed by decades of social neuroscience.',
    whyItHelps: 'Eases the shame of feeling lonely in a crowded city or family home.',
    accentTone: '#7b61b8',
    isbn: '9780393335286',
    coverUrl: 'https://covers.openlibrary.org/b/isbn/9780393335286-M.jpg?default=false',
  },
  {
    title: 'The Seven Principles for Making Marriage Work',
    author: 'John M. Gottman & Nan Silver',
    line: 'Practical research on repair, pauses, and speaking honestly in arguments.',
    summary: 'Translates decades of relationship observation into straightforward habits for everyday conflict.',
    whyItHelps: 'Strong reference if you are working on pausing anger or changing how fights go at home.',
    accentTone: '#d66558',
    isbn: '9780553447712',
    coverUrl: 'https://covers.openlibrary.org/b/isbn/9780553447712-M.jpg?default=false',
  },
  {
    title: 'Atomic Habits',
    author: 'James Clear',
    line: 'How tiny daily shifts gently break stubborn urges and loops.',
    summary: 'Breaks habit change into clear cues, tiny friction adjustments, and realistic systems rather than sheer willpower.',
    whyItHelps: 'Great companion to your Pause plan when changing late-night scrolling, avoidance, or stress habits.',
    accentTone: '#d98a2b',
    isbn: '9780735211292',
    coverUrl: 'https://covers.openlibrary.org/b/isbn/9780735211292-M.jpg?default=false',
  },
  {
    title: 'The Body Keeps the Score',
    author: 'Bessel van der Kolk',
    line: 'Why hard experiences often show up first as physical symptoms.',
    summary: 'Explains how chronic stress and trauma live in the nervous system — and why body-based calming helps alongside talking.',
    whyItHelps: 'Validates physical signals like tight chests, headaches, or exhaustion when nothing feels “wrong” on paper.',
    accentTone: '#1c7c6a',
    isbn: '9780670785933',
    coverUrl: 'https://covers.openlibrary.org/b/isbn/9780670785933-M.jpg?default=false',
  },
  {
    title: "Man's Search for Meaning",
    author: 'Viktor E. Frankl',
    line: 'Finding small anchors of purpose during genuinely painful seasons.',
    summary: 'A short, classic reflection from psychiatrist Viktor Frankl on choosing your response when circumstances are heavy.',
    whyItHelps: 'Honest about real suffering without forcing toxic positivity.',
    accentTone: '#4a72d4',
    isbn: '9780807014271',
    coverUrl: 'https://covers.openlibrary.org/b/isbn/9780807014271-M.jpg?default=false',
  },
  {
    title: 'Maybe You Should Talk to Someone',
    author: 'Lori Gottlieb',
    line: 'A warm, honest look inside real therapy — and being stuck.',
    summary: 'Written by a therapist who goes to therapy herself, demystifying what honest emotional work actually looks like.',
    whyItHelps: 'Takes the fear and stiffness out of opening up, whether to a friend, therapist, or journal.',
    accentTone: '#d66558',
    isbn: '9781328662057',
    coverUrl: 'https://covers.openlibrary.org/b/isbn/9781328662057-M.jpg?default=false',
  },
  {
    title: 'Nonviolent Communication',
    author: 'Marshall B. Rosenberg',
    line: 'Saying hard truths and boundaries clearly without cruelty.',
    summary: 'Offers a practical way to separate observations, feelings, needs, and clear requests in tense conversations.',
    whyItHelps: 'Useful when anger, guilt, or family disagreements keep turning into blame loops.',
    accentTone: '#7b61b8',
    isbn: '9781892005281',
    coverUrl: 'https://covers.openlibrary.org/b/isbn/9781892005281-M.jpg?default=false',
  },
];

export const READING_TOPICS: string[] = [
  'Loneliness',
  'Worry',
  'Feeling low',
  'Anger',
  'Family pressure',
  'Relationships',
  'Grief',
  'Sleep',
  'Self-worth',
  'Childhood hurt',
  'Work and studies',
];

export const SUPPORT_LADDER = [
  {
    step: 1,
    title: 'Peer listener',
    cost: 'Free or low cost',
    description: 'Trained everyday listeners for talking things through when you simply need to feel less alone. Not clinical therapy.',
  },
  {
    step: 2,
    title: 'Trained counsellor',
    cost: 'Affordable',
    description: 'Regular conversations with a qualified mental health counsellor for navigating stress, relationships, or life transitions.',
  },
  {
    step: 3,
    title: 'Group therapy',
    cost: 'Cost is shared',
    description: 'Small, facilitated circles with people carrying similar themes — often gentler on the wallet and less isolating.',
  },
  {
    step: 4,
    title: 'One-to-one therapist',
    cost: 'Highest cost',
    description: 'Personalised clinical support tailored to deeper patterns, grief, trauma, or persistent low mood.',
  },
];

export const HELPLINES = [
  {
    name: 'Tele-MANAS (India)',
    numbers: ['14416', '1-800-891-4416'],
    detail: 'Free, open 24×7, available in many Indian languages.',
  },
  {
    name: 'Emergency',
    numbers: ['112'],
    detail: 'If you or someone near you is in immediate physical danger.',
  },
];

export const MYTH_VS_FACT: MythFactItem[] = [
  {
    id: 'venting',
    myth: '“Venting anger by shouting or hitting a pillow clears it out.”',
    fact: 'Large reviews of 150+ studies show venting keeps heart rate and agitation high. Cooling the body down first leads to calmer conversations.',
    source: 'Kjærvik & Bushman (2024)',
  },
  {
    id: 'self-kindness',
    myth: '“Being kind to yourself makes you lazy or excuses bad behaviour.”',
    fact: 'Shame makes people hide or shut down. Warmth paired with honesty actually makes people more willing to apologise and repair mistakes.',
    source: 'Breines & Chen (2012)',
  },
  {
    id: 'breathing',
    myth: '“If I still feel worried after breathing, it didn’t work.”',
    fact: 'Slow exhales aren’t meant to erase real problems — they dial down physical tension by a notch so your thinking brain can steady itself.',
    source: 'Balban et al. (2023)',
  },
  {
    id: 'loneliness',
    myth: '“Feeling lonely means something is wrong with my personality.”',
    fact: 'Loneliness is a biological signal like thirst or hunger, not a flaw. Even people in busy homes or cities feel it when they don’t feel truly seen.',
    source: 'Holt-Lunstad et al. (2015)',
  },
  {
    id: 'overthinking',
    myth: '“Replaying an argument again and again helps me solve it.”',
    fact: 'Problem-solving creates a concrete next step; rumination just loops the same hurt without new facts — especially late at night when you’re tired.',
    source: 'Nolen-Hoeksema (2008)',
  },
  {
    id: 'therapy',
    myth: '“Therapy is only for emergencies or rock-bottom moments.”',
    fact: 'Many people use therapy like physical maintenance — to spot repeating patterns early, build boundaries, and speak honestly before stress spills over.',
    source: 'APA / NIMH guidance',
  },
];

export const DAILY_QUESTIONS: string[] = [
  'What is one small tension you are carrying today that actually belongs to tomorrow?',
  'When did your body feel even slightly more relaxed this week, and what was happening around you?',
  'If an honest friend watched how you handled yesterday, what would they appreciate — and what would they gently point out?',
  'Is there a conversation you’ve been postponing because you want to say it cleanly instead of reacting?',
  'What ordinary moment recently felt quietly good, even if the rest of the day was heavy?',
  'Which habit keeps stealing your energy late at night, and what tiny swap feels realistic this week?',
  'Are you blaming yourself for something you genuinely couldn’t control — or avoiding owning something you could?',
  'Who is one real person you could send a simple, low-pressure message to today?',
  'What feeling is sitting underneath your irritation or tiredness right now?',
  'What would “good enough for today” look like if you stopped chasing perfection for tonight?',
];

const daysAgo = (days: number, hour = 21, min = 30) => {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(hour, min, 0, 0);
  return d.toISOString();
};

const daysFromNow = (days: number) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(18, 0, 0, 0);
  return d.toISOString().slice(0, 16);
};

const dateOnlyAgo = (days: number) => {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString().slice(0, 10);
};

export const createInitialState = (): AuraState => ({
  prefs: {
    onboardingDone: false,
    world: 'morning_mist',
    keepScreenStill: false,
    soundOn: false,
    readingSuggestionsOn: true,
    contextNote: 'Sample setup: I work long hours and sometimes struggle to wind down late at night.',
    starredCalmIds: ['long-exhale', '5-4-3-2-1', 'double-sigh'],
    calmMoments: [daysAgo(1, 22, 10), daysAgo(3, 19, 45), daysAgo(5, 8, 20)],
    dismissedReminders: [],
    savedLearnItems: [],
  },
  entries: [
    {
      id: 'sample-1',
      title: 'Late night noise in my head',
      text: 'I cannot seem to sleep again tonight. Everything from this week feels louder once the lights go off. Spoke this out after one minute of slow breathing — my shoulders feel a little less tight now.',
      createdAt: daysAgo(1, 23, 15),
      mood: 'Heavy',
      spoken: true,
      aboutTherapy: true,
      tellTherapist: true,
      nameIt: {
        family: 'Alone',
        word: 'Unseen',
        firstRating: 8,
        secondRating: 6,
      },
      isSample: true,
    },
    {
      id: 'sample-2',
      title: 'Snapped at dinner',
      text: 'I snapped at him again when he asked about the electricity bill. I was worn out from work, but he didn’t deserve that tone. I felt guilty right after and stayed quiet all evening.',
      createdAt: daysAgo(3, 21, 5),
      mood: 'Low',
      spoken: false,
      tellTherapist: true,
      reflection: {
        hearing: 'You were worn out, and it came out as sharpness. Now you feel heavy about how it landed on him.',
        anotherWay: 'What was the tiredness asking for, before the conversation even began?',
        notice: 'You wrote "again". When sharpness repeats, the other person may start bracing for it even when you mean well.',
        smallStep: 'Tell him today, in one plain sentence, that your tone was about your exhaustion — not about him.',
        pauseSuggested: true,
        createdAt: daysAgo(3, 21, 8),
      },
      isSample: true,
    },
    {
      id: 'sample-3',
      title: 'A quiet walk before the rain',
      text: 'Stepped out without my phone for twenty minutes before the clouds broke. The air smelled like wet earth. Things still feel uncertain at work, yet today felt a bit lighter than Monday.',
      createdAt: daysAgo(6, 17, 40),
      mood: 'Lighter',
      spoken: false,
      isSample: true,
    },
  ],
  pausePlan: {
    habitLabel: 'Snapping in anger',
    triggers: 'Being questioned when I am already exhausted or hungry.',
    bodySigns: 'Warm face, tight jaw, voice getting faster and louder.',
    actions: ['Step away', 'Breathe', 'Drink water'],
    scriptLine: "I need ten minutes to cool down. I'll come back and we'll talk.",
    returnTo: 'Back to the conversation in 15 minutes after splashing cold water on my face.',
  },
  therapy: {
    lastSessionDate: dateOnlyAgo(10),
    nextSessionDate: daysFromNow(4),
    toSay: [
      {
        id: 'ts-1',
        text: 'How hard nights get once the house goes quiet.',
        entryId: 'sample-1',
        sayFirst: true,
        ticked: false,
      },
      {
        id: 'ts-2',
        text: 'Snapping when tired and feeling guilty afterwards.',
        entryId: 'sample-2',
        sayFirst: false,
        ticked: false,
      },
    ],
    sessions: [
      {
        id: 'sess-1',
        date: dateOnlyAgo(10),
        notes: 'Talked about noticing early body signs before raising my voice. Agreed to try the Pause plan twice before next visit.',
        discussed: ['Early signs of irritation', 'Sleep wind-down routine'],
      },
    ],
  },
  story: {
    short: 'Sample note: I have been carrying work fatigue and family expectations for a while. I am trying to respond more calmly and sleep better.',
    fuller: 'Sample note: Over the past year, work hours crept into late evenings. I tend to keep quiet until stress spills over as irritation, then feel deeply guilty afterwards. I want help building steadier boundaries and softer evenings.',
    privateNote: 'For my eyes only: I still worry about letting everyone down if I say no.',
    tags: ['Burnout', 'Family pressure', 'Guilt about boundaries'],
  },
  checkIns: [],
  bodyLogs: [
    { id: 'bl-1', date: dateOnlyAgo(1), symptoms: ['Sleeping badly', 'Low energy'] },
    { id: 'bl-2', date: dateOnlyAgo(3), symptoms: ['Sleeping badly', 'Headaches'] },
    { id: 'bl-3', date: dateOnlyAgo(5), symptoms: ['Low energy'] },
  ],
});
