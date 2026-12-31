import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Star } from 'lucide-react';
import { CALM_EXERCISES } from '../data/content';
import type { CalmExercise } from '../types';

interface CalmViewProps {
  starredIds: string[];
  onToggleStar: (id: string) => void;
  onStartExercise: (id: string) => void;
  onOpenPausePlan: () => void;
  onBack?: () => void;
  onOpenHelp?: () => void;
}

const GROUPS: ('All' | CalmExercise['group'])[] = [
  'All',
  'Breathing',
  'Body and senses',
  'Imagery',
  'Thinking',
];

const GROUP_COLORS: Record<CalmExercise['group'], { color: string; soft: string }> = {
  Breathing: { color: '#1c7c6a', soft: '#e0f2ed' },
  'Body and senses': { color: '#d98a2b', soft: '#fdf2e2' },
  Imagery: { color: '#4a72d4', soft: '#e8eefc' },
  Thinking: { color: '#7b61b8', soft: '#f0ebf9' },
};

const INTERACTIVE_LABEL: Record<string, string> = {
  'long-exhale': 'Breathing orb',
  'box-breathing': 'Box pacer',
  'double-sigh': 'Sigh guide',
  '5-4-3-2-1': 'Tap-to-collect',
  'tense-release': 'Body zones',
  'butterfly-hug': 'Left/right tap pads',
  'leaves-stream': 'Floating leaf stream',
  'count-back-7': 'Number rail game',
  'worry-later': 'Seal & set aside',
};

export const CalmView: React.FC<CalmViewProps> = ({
  starredIds,
  onToggleStar,
  onStartExercise,
  onOpenPausePlan,
  onBack,
  onOpenHelp,
}) => {
  const [group, setGroup] = useState<'All' | CalmExercise['group']>('All');
  const visible = CALM_EXERCISES.filter((e) => group === 'All' || e.group === group);

  return (
    <div className="min-h-full">
      {onBack && (
        <div
          className="sticky top-0 z-10 border-b backdrop-blur-md"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--bg) 90%, transparent)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-4">
            <button
              type="button"
              onClick={onBack}
              className="min-h-[40px] px-3 -ml-3 rounded-xl inline-flex items-center gap-2 text-sm font-semibold cursor-pointer aura-btn-press hover:bg-black/5"
              style={{ color: 'var(--ink)' }}
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back</span>
            </button>
            {onOpenHelp && (
              <button
                type="button"
                onClick={onOpenHelp}
                className="min-h-[38px] px-3.5 rounded-xl text-xs font-semibold cursor-pointer aura-btn-press"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
              >
                Help now
              </button>
            )}
          </div>
        </div>
      )}

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end">
          <div className="lg:col-span-7 space-y-2">
            <h1 className="font-display text-3xl sm:text-4xl font-normal">Quick resets & tools</h1>
            <p className="text-sm sm:text-base max-w-xl" style={{ color: 'var(--ink-muted)' }}>
              Thirteen hands-on offline exercises — tap pads, drifting leaves, breathing orbs, and grounding checklists. Zero AI, works offline.
            </p>
          </div>
        <div className="lg:col-span-5">
          <button
            type="button"
            onClick={onOpenPausePlan}
            className="w-full rounded-3xl p-5 text-left flex items-center justify-between gap-4 cursor-pointer aura-btn-press border"
            style={{ backgroundColor: 'var(--coral-soft)', borderColor: '#ecc3bc', color: 'var(--coral-ink)' }}
          >
            <div className="space-y-0.5">
              <p className="font-display text-lg font-normal">My pause plan</p>
              <p className="text-xs opacity-85">A calm reset plan for any habit or urge — anger is just one.</p>
            </div>
            <ArrowRight className="h-5 w-5 shrink-0" />
          </button>
        </div>
      </div>

      {/* Interactive group filter */}
      <div className="flex flex-wrap items-center gap-2">
        {GROUPS.map((g) => {
          const active = group === g;
          return (
            <button
              key={g}
              type="button"
              onClick={() => setGroup(g)}
              className="min-h-[40px] px-4 rounded-xl text-xs font-semibold cursor-pointer aura-btn-press whitespace-nowrap border"
              style={{
                backgroundColor: active ? 'var(--accent)' : 'var(--surface)',
                color: active ? '#fff' : 'var(--ink-muted)',
                borderColor: active ? 'var(--accent)' : 'var(--border)',
              }}
            >
              {g}
            </button>
          );
        })}
      </div>

      {/* Colorful interactive cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {visible.map((ex) => {
          const starred = starredIds.includes(ex.id);
          const tone = GROUP_COLORS[ex.group];
          const playMode = INTERACTIVE_LABEL[ex.id] || 'Guided steps';
          return (
            <div key={ex.id} className="aura-card-interactive p-5 flex flex-col justify-between gap-5">
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-xs font-semibold" style={{ color: tone.color }}>
                    {ex.group} · {playMode}
                  </p>
                  <button
                    type="button"
                    onClick={() => onToggleStar(ex.id)}
                    className="min-h-[36px] min-w-[36px] -mt-1.5 -mr-1.5 flex items-center justify-center rounded-lg cursor-pointer"
                    aria-label={starred ? `Remove ${ex.title} from favourites` : `Star ${ex.title}`}
                    style={{ color: starred ? '#d98a2b' : 'var(--ink-subtle)' }}
                  >
                    <Star className={`h-4 w-4 ${starred ? 'fill-current' : ''}`} />
                  </button>
                </div>
                <h2 className="font-display text-xl font-normal leading-snug">{ex.title}</h2>
                <p className="text-sm leading-relaxed" style={{ color: 'var(--ink-muted)' }}>
                  {ex.summary}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onStartExercise(ex.id)}
                className="min-h-[44px] w-full rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer aura-btn-press"
                style={{ backgroundColor: tone.soft, color: tone.color }}
              >
                <span>Play & settle</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          );
        })}
      </div>

      <p className="text-xs" style={{ color: 'var(--ink-subtle)' }}>
        Cannot picture scenes easily in your mind? Skip the Imagery group — every Breathing, Body and senses, and Thinking practice works without mental pictures.
      </p>
      </div>
    </div>
  );
};
