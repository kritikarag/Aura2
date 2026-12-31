import { useEffect, useState } from 'react';
import {
  BookOpen,
  HeartHandshake,
  NotebookPen,
  Settings,
  Sun,
  Users,
  WifiOff,
} from 'lucide-react';
import { CalmRunnerModal } from './components/CalmRunnerModal';
import { CalmView } from './components/CalmView';
import { HelpNowSheet } from './components/HelpNowSheet';
import { JournalView } from './components/JournalView';
import { LearnView } from './components/LearnView';
import { Onboarding } from './components/Onboarding';
import { PausePlanModal } from './components/PausePlanModal';
import { PinLock } from './components/PinLock';
import { SettingsModal } from './components/SettingsModal';
import { TherapyView } from './components/TherapyView';
import { TodayView } from './components/TodayView';
import { WallView } from './components/WallView';
import { createInitialState } from './data/content';
import { useOnlineStatus } from './hooks/usePWAInstall';
import type {
  AuraState,
  JournalEntry,
  MoodLevel,
  MyStory,
  PausePlan,
  QuestionnaireRecord,
  SavedLearnItem,
  TabId,
  TherapyState,
} from './types';
import { clearAuraState, loadAuraState, saveAuraState } from './utils/storage';

const NAV_ITEMS: { id: TabId; label: string; icon: typeof Sun }[] = [
  { id: 'today', label: 'Today', icon: Sun },
  { id: 'journal', label: 'Journal', icon: NotebookPen },
  { id: 'therapy', label: 'Therapy', icon: HeartHandshake },
  { id: 'learn', label: 'Learn', icon: BookOpen },
  { id: 'wall', label: 'Wall', icon: Users },
];

export default function App() {
  const [state, setState] = useState<AuraState>(() => loadAuraState());
  const [activeTab, setActiveTab] = useState<TabId>('today');
  const [currentMood, setCurrentMood] = useState<MoodLevel>('Okay');
  const [unlocked, setUnlocked] = useState<boolean>(() => !loadAuraState().prefs.pinHash);

  const [helpOpen, setHelpOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [pauseOpen, setPauseOpen] = useState(false);
  const [activeCalmId, setActiveCalmId] = useState<string | null>(null);
  const [calmOverlayOpen, setCalmOverlayOpen] = useState(false);
  const [journalPrompt, setJournalPrompt] = useState<string | null>(null);

  const isOnline = useOnlineStatus();

  // Lock background scroll and allow Escape to return from the tools overlay
  useEffect(() => {
    if (!calmOverlayOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !activeCalmId && !pauseOpen && !helpOpen && !settingsOpen) {
        setCalmOverlayOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [calmOverlayOpen, activeCalmId, pauseOpen, helpOpen, settingsOpen]);

  // Persist locally on every change
  useEffect(() => {
    saveAuraState(state);
  }, [state]);

  // Apply reduced-motion switch only (single unified theme)
  useEffect(() => {
    const html = document.documentElement;
    html.classList.remove('dark');
    if (state.prefs.keepScreenStill) {
      html.classList.add('still-screen');
    } else {
      html.classList.remove('still-screen');
    }
  }, [state.prefs.keepScreenStill]);

  // State updaters
  const updatePrefs = (patch: Partial<AuraState['prefs']>) => {
    setState((prev) => ({ ...prev, prefs: { ...prev.prefs, ...patch } }));
    if (patch.pinHash === undefined && 'pinHash' in patch) {
      setUnlocked(true);
    }
  };

  const addEntry = (entry: Omit<JournalEntry, 'id' | 'createdAt'>) => {
    const newEntry: JournalEntry = {
      ...entry,
      id: `entry-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({ ...prev, entries: [newEntry, ...prev.entries] }));
  };

  const updateEntry = (id: string, patch: Partial<JournalEntry>, clearReflection = false) => {
    setState((prev) => ({
      ...prev,
      entries: prev.entries.map((e) => {
        if (e.id !== id) return e;
        return {
          ...e,
          ...patch,
          updatedAt: new Date().toISOString(),
          reflection: clearReflection ? undefined : patch.reflection ?? e.reflection,
        };
      }),
    }));
  };

  const deleteEntry = (id: string) => {
    setState((prev) => ({
      ...prev,
      entries: prev.entries.filter((e) => e.id !== id),
    }));
  };

  const toggleTellTherapist = (entry: JournalEntry) => {
    setState((prev) => {
      const already = Boolean(entry.tellTherapist);
      const nextEntries = prev.entries.map((e) =>
        e.id === entry.id ? { ...e, tellTherapist: !already } : e
      );
      let nextToSay = prev.therapy.toSay;
      if (!already) {
        nextToSay = [
          ...nextToSay,
          {
            id: `ts-${Date.now()}`,
            text: entry.title || entry.text.slice(0, 90),
            entryId: entry.id,
            ticked: false,
          },
        ];
      } else {
        nextToSay = nextToSay.filter((t) => t.entryId !== entry.id);
      }
      return {
        ...prev,
        entries: nextEntries,
        therapy: { ...prev.therapy, toSay: nextToSay },
      };
    });
  };

  const toggleStarCalm = (id: string) => {
    setState((prev) => {
      const exists = prev.prefs.starredCalmIds.includes(id);
      return {
        ...prev,
        prefs: {
          ...prev.prefs,
          starredCalmIds: exists
            ? prev.prefs.starredCalmIds.filter((x) => x !== id)
            : [...prev.prefs.starredCalmIds, id],
        },
      };
    });
  };

  const toggleSavedLearnItem = (item: Omit<SavedLearnItem, 'savedAt'>) => {
    setState((prev) => {
      const current = prev.prefs.savedLearnItems ?? [];
      const exists = current.some((x) => x.id === item.id);
      return {
        ...prev,
        prefs: {
          ...prev.prefs,
          savedLearnItems: exists
            ? current.filter((x) => x.id !== item.id)
            : [{ ...item, savedAt: new Date().toISOString() }, ...current],
        },
      };
    });
  };

  const recordCalmMoment = () => {
    setState((prev) => ({
      ...prev,
      prefs: {
        ...prev.prefs,
        calmMoments: [new Date().toISOString(), ...prev.prefs.calmMoments],
      },
    }));
  };

  const toggleBodySymptom = (date: string, symptom: string) => {
    setState((prev) => {
      const existing = prev.bodyLogs.find((b) => b.date === date);
      if (existing) {
        const has = existing.symptoms.includes(symptom);
        const nextSyms = has
          ? existing.symptoms.filter((s) => s !== symptom)
          : [...existing.symptoms, symptom];
        return {
          ...prev,
          bodyLogs: prev.bodyLogs.map((b) => (b.date === date ? { ...b, symptoms: nextSyms } : b)),
        };
      }
      return {
        ...prev,
        bodyLogs: [{ id: `bl-${Date.now()}`, date, symptoms: [symptom] }, ...prev.bodyLogs],
      };
    });
  };

  const updateTherapy = (patch: Partial<TherapyState>) => {
    setState((prev) => ({ ...prev, therapy: { ...prev.therapy, ...patch } }));
  };

  const updateStory = (story: MyStory) => {
    setState((prev) => ({ ...prev, story }));
  };

  const addCheckIn = (record: QuestionnaireRecord) => {
    setState((prev) => ({ ...prev, checkIns: [record, ...prev.checkIns] }));
  };

  const updateCheckInExplanation = (id: string, explanation: string) => {
    setState((prev) => ({
      ...prev,
      checkIns: prev.checkIns.map((c) => (c.id === id ? { ...c, aiExplanation: explanation } : c)),
    }));
  };

  const savePausePlan = (pausePlan: PausePlan) => {
    setState((prev) => ({ ...prev, pausePlan }));
  };

  const eraseEverything = () => {
    clearAuraState();
    const fresh = createInitialState();
    setState({ ...fresh, entries: [], checkIns: [], bodyLogs: [], prefs: { ...fresh.prefs, onboardingDone: false } });
    setUnlocked(true);
  };

  // Optional PIN lock gate
  if (state.prefs.pinHash && !unlocked) {
    return <PinLock expectedHash={state.prefs.pinHash} onUnlock={() => setUnlocked(true)} />;
  }

  // First-visit interactive 3-step welcome
  if (!state.prefs.onboardingDone) {
    return (
      <Onboarding
        soundOn={state.prefs.soundOn}
        onToggleSound={() => updatePrefs({ soundOn: !state.prefs.soundOn })}
        onComplete={() => updatePrefs({ onboardingDone: true })}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col" style={{ backgroundColor: 'var(--bg)', color: 'var(--ink)' }}>
      {/* Clean 3-zone Top Bar (Desktop & Mobile) */}
      <header
        className="sticky top-0 z-30 border-b backdrop-blur-md no-print"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--bg) 88%, transparent)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-6">
          {/* Zone 1: Single wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('today')}
            className="font-display text-2xl font-medium tracking-tight whitespace-nowrap shrink-0 cursor-pointer"
            style={{ color: 'var(--ink)' }}
          >
            Aura
          </button>

          {/* Zone 2: 5 concise single-line nav links (desktop) */}
          <nav className="hidden md:flex items-center gap-7" aria-label="Main navigation">
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`py-1 text-sm whitespace-nowrap shrink-0 cursor-pointer transition-colors border-b-2 ${
                    active ? 'font-semibold' : 'font-medium border-transparent'
                  }`}
                  style={{
                    color: active ? 'var(--ink)' : 'var(--ink-muted)',
                    borderBottomColor: active ? 'var(--accent)' : 'transparent',
                  }}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Help now + quiet settings icon */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl cursor-pointer transition-colors"
              style={{ color: 'var(--ink-muted)' }}
              aria-label="Settings and privacy"
              title="Settings"
            >
              <Settings className="h-[18px] w-[18px]" />
            </button>
            <button
              type="button"
              onClick={() => setHelpOpen(true)}
              className="min-h-[40px] px-4 rounded-xl text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
            >
              Help now
            </button>
          </div>
        </div>
      </header>

      {/* Calm offline notice when disconnected */}
      {!isOnline && (
        <div
          className="px-4 py-2 text-center text-xs flex items-center justify-center gap-2 no-print"
          style={{ backgroundColor: 'var(--warn-bg)', color: 'var(--warn-ink)' }}
        >
          <WifiOff className="h-3.5 w-3.5" />
          <span>Offline — Journal, Calm exercises, Therapy notes, and Learn still work on this device.</span>
        </div>
      )}

      {/* Main content area */}
      <main className="flex-1 pb-24 md:pb-12">
        {activeTab === 'today' && (
          <TodayView
            state={state}
            currentMood={currentMood}
            onSelectMood={setCurrentMood}
            onQuickSaveEntry={(text, mood, spoken, title) => {
              const todayStr = new Date().toISOString().slice(0, 10);
              const todayBody = state.bodyLogs.find((b) => b.date === todayStr)?.symptoms ?? [];
              addEntry({
                title,
                text,
                mood,
                spoken,
                bodySymptoms: todayBody.length > 0 ? [...todayBody] : undefined,
              });
            }}
            onStartCalm={(id) => setActiveCalmId(id)}
            onOpenPausePlan={() => setPauseOpen(true)}
            onLogBodySymptom={(sym) => toggleBodySymptom(new Date().toISOString().slice(0, 10), sym)}
            onDismissReminder={(id) =>
              updatePrefs({ dismissedReminders: [...state.prefs.dismissedReminders, id] })
            }
            onOpenSettings={() => setSettingsOpen(true)}
            onOpenHelp={() => setHelpOpen(true)}
            onOpenAllTools={() => setCalmOverlayOpen(true)}
            onNavigateTab={(tab) => setActiveTab(tab)}
          />
        )}

        {activeTab === 'journal' && (
          <JournalView
            state={state}
            currentMood={currentMood}
            initialPrompt={journalPrompt}
            onConsumeInitialPrompt={() => setJournalPrompt(null)}
            onAddEntry={addEntry}
            onUpdateEntry={updateEntry}
            onDeleteEntry={deleteEntry}
            onToggleTellTherapist={toggleTellTherapist}
            onOpenPausePlan={() => setPauseOpen(true)}
            onOpenHelp={() => setHelpOpen(true)}
            onOpenLearn={() => setActiveTab('learn')}
          />
        )}

        {activeTab === 'therapy' && (
          <TherapyView
            state={state}
            onUpdateTherapy={updateTherapy}
            onUpdateStory={updateStory}
            onAddCheckIn={addCheckIn}
            onUpdateCheckInExplanation={updateCheckInExplanation}
            onToggleBodySymptom={toggleBodySymptom}
            onMarkExported={() => updatePrefs({ lastExportDate: new Date().toISOString() })}
            onOpenHelp={() => setHelpOpen(true)}
          />
        )}

        {activeTab === 'learn' && (
          <LearnView
            savedItems={state.prefs.savedLearnItems ?? []}
            onToggleSave={toggleSavedLearnItem}
            onTryCalm={(id) => setActiveCalmId(id)}
            onWriteInJournal={(promptText) => {
              if (promptText) setJournalPrompt(promptText);
              setActiveTab('journal');
            }}
            onOpenHelp={() => setHelpOpen(true)}
            onOpenWall={() => setActiveTab('wall')}
          />
        )}

        {activeTab === 'wall' && (
          <WallView onOpenHelp={() => setHelpOpen(true)} />
        )}
      </main>

      {/* Quiet desktop footer */}
      <footer
        className="hidden md:block border-t py-6 px-8 no-print"
        style={{ borderColor: 'var(--border-subtle)', color: 'var(--ink-subtle)' }}
      >
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-4 text-xs tabular-nums">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span>Tele-MANAS: 14416 / 1-800-891-4416 (free, 24×7)</span>
            <span aria-hidden="true">·</span>
            <span>Emergency: 112</span>
          </div>
          <div className="flex items-center gap-4">
            <span>Your words stay on this device</span>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="underline underline-offset-2 cursor-pointer"
              style={{ color: 'var(--ink-muted)' }}
            >
              Settings & backup
            </button>
          </div>
        </div>
      </footer>

      {/* Mobile bottom thumb-zone tab bar */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 border-t backdrop-blur-md pb-safe no-print"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--surface) 94%, transparent)',
          borderColor: 'var(--border)',
        }}
      >
        <div className="grid grid-cols-5 h-16 items-center">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className="min-h-[48px] flex flex-col items-center justify-center gap-1 cursor-pointer"
                style={{ color: active ? 'var(--accent)' : 'var(--ink-subtle)' }}
              >
                <Icon className="h-[20px] w-[20px]" strokeWidth={active ? 2.2 : 1.75} />
                <span className={`text-[10px] tracking-tight ${active ? 'font-semibold' : 'font-medium'}`}>
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Full-screen Tools overlay opened from Quick resets */}
      {calmOverlayOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Quick resets and calm tools"
          className="fixed inset-0 z-[45] overflow-y-auto pb-8"
          style={{ backgroundColor: 'var(--bg)' }}
        >
          <CalmView
            starredIds={state.prefs.starredCalmIds}
            onToggleStar={toggleStarCalm}
            onStartExercise={(id) => setActiveCalmId(id)}
            onOpenPausePlan={() => setPauseOpen(true)}
            onBack={() => setCalmOverlayOpen(false)}
            onOpenHelp={() => setHelpOpen(true)}
          />
        </div>
      )}

      {/* Modals & Sheets */}
      <HelpNowSheet
        open={helpOpen}
        starredCalmIds={state.prefs.starredCalmIds}
        onClose={() => setHelpOpen(false)}
        onStartCalm={(id) => setActiveCalmId(id)}
        onOpenPausePlan={() => setPauseOpen(true)}
      />

      <SettingsModal
        open={settingsOpen}
        state={state}
        onClose={() => setSettingsOpen(false)}
        onUpdatePrefs={updatePrefs}
        onRestoreState={(restored) => {
          setState(restored);
          setUnlocked(!restored.prefs.pinHash);
        }}
        onEraseEverything={eraseEverything}
        onReplayOnboarding={() => updatePrefs({ onboardingDone: false })}
      />

      <CalmRunnerModal
        exerciseId={activeCalmId}
        soundOn={state.prefs.soundOn}
        keepScreenStill={state.prefs.keepScreenStill}
        onToggleSound={() => updatePrefs({ soundOn: !state.prefs.soundOn })}
        onClose={() => setActiveCalmId(null)}
        onCompleteCalmMoment={recordCalmMoment}
        onOpenHelp={() => setHelpOpen(true)}
      />

      <PausePlanModal
        open={pauseOpen}
        plan={state.pausePlan}
        onSave={savePausePlan}
        onClose={() => setPauseOpen(false)}
      />
    </div>
  );
}
