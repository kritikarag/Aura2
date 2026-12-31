import React, { useState } from 'react';
import { Edit3, Sparkles, X } from 'lucide-react';
import { PAUSE_ACTION_SUGGESTIONS, PAUSE_HABIT_EXAMPLES } from '../data/content';
import type { PausePlan } from '../types';

interface PausePlanModalProps {
  open: boolean;
  plan: PausePlan;
  onSave: (plan: PausePlan) => void;
  onClose: () => void;
}

export const PausePlanModal: React.FC<PausePlanModalProps> = ({ open, plan, onSave, onClose }) => {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<PausePlan>(plan);
  const [drafting, setDrafting] = useState(false);
  const [draftError, setDraftError] = useState('');
  const [draftNote, setDraftNote] = useState('');

  if (!open) return null;

  const currentHabit = plan.habitLabel?.trim() || 'Any habit or urge';

  const clearDraftMessages = () => {
    setDraftError('');
    setDraftNote('');
  };

  const handleClose = () => {
    clearDraftMessages();
    setEditing(false);
    onClose();
  };

  const handleDraftWithAura = async () => {
    const habitLabel = (draft.habitLabel ?? '').trim();
    if (!habitLabel || drafting) return;
    setDrafting(true);
    clearDraftMessages();
    try {
      const res = await fetch('/api/draft-pause-plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ habitLabel }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not draft a plan right now.');
      setDraft((prev) => ({
        ...prev,
        habitLabel,
        triggers: typeof data.triggers === 'string' && data.triggers.trim() ? data.triggers.trim() : prev.triggers,
        bodySigns: typeof data.bodySigns === 'string' && data.bodySigns.trim() ? data.bodySigns.trim() : prev.bodySigns,
        actions: Array.isArray(data.actions) && data.actions.length > 0 ? data.actions : prev.actions,
        scriptLine: typeof data.scriptLine === 'string' && data.scriptLine.trim() ? data.scriptLine.trim() : prev.scriptLine,
        returnTo: typeof data.returnTo === 'string' && data.returnTo.trim() ? data.returnTo.trim() : prev.returnTo,
      }));
      setDraftNote('Draft filled below — tweak anything so it sounds like you before saving.');
    } catch (err) {
      setDraftError(err instanceof Error ? err.message : 'Could not draft a plan right now.');
    } finally {
      setDrafting(false);
    }
  };

  const toggleAction = (act: string) => {
    setDraft((prev) => ({
      ...prev,
      actions: prev.actions.includes(act)
        ? prev.actions.filter((a) => a !== act)
        : [...prev.actions, act],
    }));
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="My pause plan"
      onClick={handleClose}
    >
      <div
        className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl border p-6 sm:p-8 space-y-6"
        style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--ink)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium" style={{ color: 'var(--accent)' }}>
              My pause plan · {currentHabit}
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-normal mt-0.5">
              {editing ? 'Shape your pause plan' : 'Pause before acting'}
            </h2>
            {editing && (
              <p className="text-xs mt-1" style={{ color: 'var(--ink-muted)' }}>
                Build this for any habit or urge you want to break — anger is just one example.
              </p>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {!editing && (
              <button
                type="button"
                onClick={() => {
                  setDraft({ ...plan, habitLabel: plan.habitLabel ?? 'Snapping in anger' });
                  setEditing(true);
                }}
                className="min-h-[40px] px-3 rounded-xl border text-xs inline-flex items-center gap-1.5 cursor-pointer"
                style={{ borderColor: 'var(--border)', color: 'var(--ink-muted)' }}
              >
                <Edit3 className="h-3.5 w-3.5" /> Edit
              </button>
            )}
            <button
              type="button"
              onClick={handleClose}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-full border cursor-pointer"
              style={{ borderColor: 'var(--border)', color: 'var(--ink-muted)' }}
              aria-label="Close Pause plan"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {!editing ? (
          /* Large-type calm view for the moment an urge hits */
          <div className="space-y-6">
            <div className="rounded-2xl p-5 space-y-2" style={{ backgroundColor: 'var(--accent-soft)' }}>
              <p className="text-xs font-medium" style={{ color: 'var(--accent)' }}>
                What I will say or remind myself
              </p>
              <p className="font-display text-2xl leading-snug" style={{ color: 'var(--ink)' }}>
                “{plan.scriptLine || "I need ten minutes before I act on this."}”
              </p>
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-medium" style={{ color: 'var(--ink-subtle)' }}>
                What I will do instead
              </p>
              <p className="text-lg font-medium">{plan.actions.join('  ·  ') || 'Step away · Breathe · Drink water'}</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t text-sm" style={{ borderColor: 'var(--border-subtle)' }}>
              <div>
                <p className="text-xs mb-1" style={{ color: 'var(--ink-subtle)' }}>
                  Early signs to watch for
                </p>
                <p>{plan.bodySigns || 'Restlessness, tight jaw, reaching automatically.'}</p>
              </div>
              <div>
                <p className="text-xs mb-1" style={{ color: 'var(--ink-subtle)' }}>
                  How I will reset or return
                </p>
                <p>{plan.returnTo || 'Return once my head feels clearer.'}</p>
              </div>
            </div>
          </div>
        ) : (
          /* 6-step builder for any habit or urge */
          <div className="space-y-4">
            <div className="space-y-2">
              <label className="text-xs font-medium block">1. Which habit or urge is this for?</label>
              <input
                type="text"
                value={draft.habitLabel ?? ''}
                onChange={(e) => setDraft({ ...draft, habitLabel: e.target.value })}
                maxLength={60}
                placeholder="e.g., Late-night scrolling, snapping in anger, avoiding work…"
                className="w-full min-h-[42px] rounded-xl border px-3 text-sm"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--ink)' }}
              />
              <div className="flex flex-wrap gap-1.5">
                {PAUSE_HABIT_EXAMPLES.map((ex) => {
                  const active = (draft.habitLabel ?? '').toLowerCase() === ex.toLowerCase();
                  return (
                    <button
                      key={ex}
                      type="button"
                      onClick={() => setDraft({ ...draft, habitLabel: ex })}
                      className="min-h-[30px] px-2.5 rounded-lg border text-[11px] font-medium cursor-pointer"
                      style={{
                        borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                        backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg)',
                        color: active ? 'var(--accent)' : 'var(--ink-muted)',
                      }}
                    >
                      {ex}
                    </button>
                  );
                })}
              </div>
              <div className="rounded-2xl border p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3" style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border-subtle)' }}>
                <div className="space-y-0.5">
                  <p className="text-xs font-medium" style={{ color: 'var(--ink)' }}>
                    Want a starting draft?
                  </p>
                  <p className="text-[11px] leading-snug" style={{ color: 'var(--ink-subtle)' }}>
                    Sends only this habit name to draft editable ideas. Nothing is stored.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleDraftWithAura}
                  disabled={drafting || !(draft.habitLabel ?? '').trim()}
                  className="min-h-[38px] px-4 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-45 aura-btn-press"
                  style={{ backgroundColor: 'var(--sky)', color: '#fff' }}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>{drafting ? 'Drafting…' : 'Draft with Aura'}</span>
                </button>
              </div>
              {draftNote && (
                <p className="text-xs font-medium" style={{ color: 'var(--accent)' }}>
                  {draftNote}
                </p>
              )}
              {draftError && (
                <p className="text-xs" style={{ color: 'var(--crisis-ink)' }}>
                  {draftError}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium block">2. What usually triggers it?</label>
              <input
                type="text"
                value={draft.triggers}
                onChange={(e) => setDraft({ ...draft, triggers: e.target.value })}
                placeholder="Boredom, exhaustion, feeling dismissed, late nights…"
                className="w-full min-h-[42px] rounded-xl border px-3 text-sm"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--ink)' }}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium block">3. What are the early signs in my body or mind?</label>
              <input
                type="text"
                value={draft.bodySigns}
                onChange={(e) => setDraft({ ...draft, bodySigns: e.target.value })}
                placeholder="Tight jaw, urge to escape, restless hands, racing thoughts…"
                className="w-full min-h-[42px] rounded-xl border px-3 text-sm"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--ink)' }}
              />
            </div>

            <div className="space-y-2">
              <label className="text-xs font-medium block">4. What will I do instead?</label>
              <div className="flex flex-wrap gap-2">
                {PAUSE_ACTION_SUGGESTIONS.map((act) => {
                  const active = draft.actions.includes(act);
                  return (
                    <button
                      key={act}
                      type="button"
                      onClick={() => toggleAction(act)}
                      className="min-h-[36px] px-3 rounded-xl border text-xs font-medium cursor-pointer"
                      style={{
                        borderColor: active ? 'var(--accent)' : 'var(--border)',
                        backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg)',
                        color: active ? 'var(--accent)' : 'var(--ink)',
                      }}
                    >
                      {act}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium block">5. What will I say or remind myself?</label>
              <input
                type="text"
                value={draft.scriptLine}
                onChange={(e) => setDraft({ ...draft, scriptLine: e.target.value })}
                placeholder="I can pause for ten minutes before deciding."
                className="w-full min-h-[42px] rounded-xl border px-3 text-sm"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--ink)' }}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium block">6. How will I reset or who will I come back to?</label>
              <input
                type="text"
                value={draft.returnTo}
                onChange={(e) => setDraft({ ...draft, returnTo: e.target.value })}
                placeholder="Check back with myself — or talk calmly once steady."
                className="w-full min-h-[42px] rounded-xl border px-3 text-sm"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--ink)' }}
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  clearDraftMessages();
                  setEditing(false);
                }}
                className="min-h-[42px] px-4 rounded-xl border text-sm cursor-pointer"
                style={{ borderColor: 'var(--border)' }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onSave({
                    ...draft,
                    habitLabel: draft.habitLabel?.trim() || 'Any habit or urge',
                  });
                  clearDraftMessages();
                  setEditing(false);
                }}
                className="min-h-[42px] px-5 rounded-xl text-sm font-medium cursor-pointer"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
              >
                Save plan
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
