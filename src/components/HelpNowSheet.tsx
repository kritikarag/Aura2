import React from 'react';
import { ArrowRight, Phone, ShieldAlert, X } from 'lucide-react';
import { CALM_EXERCISES, HELPLINES, SUPPORT_LADDER } from '../data/content';

interface HelpNowSheetProps {
  open: boolean;
  starredCalmIds: string[];
  onClose: () => void;
  onStartCalm: (exerciseId: string) => void;
  onOpenPausePlan: () => void;
}

export const HelpNowSheet: React.FC<HelpNowSheetProps> = ({
  open,
  starredCalmIds,
  onClose,
  onStartCalm,
  onOpenPausePlan,
}) => {
  if (!open) return null;

  const favouriteExercises = CALM_EXERCISES.filter((ex) => starredCalmIds.includes(ex.id)).slice(0, 4);
  const quickList = favouriteExercises.length > 0 ? favouriteExercises : CALM_EXERCISES.slice(0, 3);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-xs p-0 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Help now"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl border p-6 space-y-6"
        style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--ink)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-2xl font-normal">Help now</h2>
            <p className="text-sm" style={{ color: 'var(--ink-muted)' }}>
              Simple steps first. Take one thing at a time.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full border cursor-pointer"
            style={{ borderColor: 'var(--border)', color: 'var(--ink-muted)' }}
            aria-label="Close Help now"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Favourite calm exercises first */}
        <section className="space-y-3">
          <h3 className="text-sm font-semibold" style={{ color: 'var(--ink)' }}>
            Settle your body first
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {quickList.map((ex) => (
              <button
                key={ex.id}
                type="button"
                onClick={() => {
                  onClose();
                  onStartCalm(ex.id);
                }}
                className="min-h-[52px] text-left rounded-xl border px-4 py-3 flex items-center justify-between gap-3 cursor-pointer transition-colors"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium truncate">{ex.title}</p>
                  <p className="text-xs truncate" style={{ color: 'var(--ink-subtle)' }}>
                    {ex.group}
                  </p>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0" style={{ color: 'var(--accent)' }} />
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenPausePlan();
            }}
            className="w-full min-h-[48px] rounded-xl px-4 py-3 text-left flex items-center justify-between font-medium text-sm cursor-pointer"
            style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
          >
            <span>Open my Pause plan (for anger or any habit)</span>
            <ArrowRight className="h-4 w-4 shrink-0" />
          </button>
        </section>

        {/* Crisis helplines */}
        <section
          className="rounded-2xl border p-4 space-y-3"
          style={{
            backgroundColor: 'var(--crisis-bg)',
            borderColor: 'var(--crisis-border)',
            color: 'var(--crisis-ink)',
          }}
        >
          <div className="flex items-center gap-2 font-semibold text-sm">
            <ShieldAlert className="h-4 w-4 shrink-0" />
            <span>Talk to a real person now</span>
          </div>
          <div className="space-y-3 tabular-nums">
            {HELPLINES.map((h) => (
              <div key={h.name} className="space-y-0.5">
                <div className="flex flex-wrap items-center gap-x-2 text-sm">
                  <Phone className="h-3.5 w-3.5 shrink-0" />
                  <span className="font-semibold">{h.name}:</span>
                  {h.numbers.map((num, idx) => (
                    <React.Fragment key={num}>
                      {idx > 0 && <span>or</span>}
                      <a href={`tel:${num.replace(/[^0-9]/g, '')}`} className="underline underline-offset-2 font-semibold">
                        {num}
                      </a>
                    </React.Fragment>
                  ))}
                </div>
                <p className="text-xs opacity-90 pl-5">{h.detail}</p>
              </div>
            ))}
          </div>
          <p className="text-xs pt-1 opacity-90 border-t" style={{ borderColor: 'var(--crisis-border)' }}>
            If you can, message one person you trust — even a short “Having a hard night, can we talk?” counts.
          </p>
        </section>

        {/* Human support ladder summary */}
        <section className="space-y-2.5">
          <h3 className="text-sm font-semibold">Kinds of human support</h3>
          <div className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
            {SUPPORT_LADDER.map((item) => (
              <div key={item.step} className="py-2.5 flex items-baseline justify-between gap-4">
                <p className="text-sm font-medium">
                  {item.step}. {item.title}
                </p>
                <span className="text-xs whitespace-nowrap" style={{ color: 'var(--ink-subtle)' }}>
                  {item.cost}
                </span>
              </div>
            ))}
          </div>
          <p className="text-xs" style={{ color: 'var(--ink-subtle)' }}>
            These services are not offered inside Aura yet. Tele-MANAS is free and open right now.
          </p>
        </section>
      </div>
    </div>
  );
};
