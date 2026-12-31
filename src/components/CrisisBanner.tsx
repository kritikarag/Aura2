import React from 'react';
import { Phone, ShieldAlert } from 'lucide-react';
import { HELPLINES } from '../data/content';

interface CrisisBannerProps {
  compact?: boolean;
  onOpenHelp?: () => void;
}

export const CrisisBanner: React.FC<CrisisBannerProps> = ({ compact = false, onOpenHelp }) => {
  return (
    <div
      role="alert"
      className="rounded-2xl border p-4 sm:p-5"
      style={{
        backgroundColor: 'var(--crisis-bg)',
        borderColor: 'var(--crisis-border)',
        color: 'var(--crisis-ink)',
      }}
    >
      <div className="flex items-start gap-3">
        <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
        <div className="min-w-0 flex-1 space-y-2">
          <p className="font-medium leading-snug">
            If things feel unsafe or heavy right now, real human help is available.
          </p>
          {!compact && (
            <p className="text-sm opacity-90">
              What you wrote stays private on this device. Nobody else is alerted, and nobody watches this app around the clock — so please reach out to someone who can be there with you.
            </p>
          )}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 text-sm tabular-nums">
            {HELPLINES.map((h) => (
              <div key={h.name} className="flex flex-wrap items-center gap-2">
                <Phone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="font-semibold">{h.name}:</span>
                {h.numbers.map((num, i) => (
                  <React.Fragment key={num}>
                    {i > 0 && <span aria-hidden="true">·</span>}
                    <a href={`tel:${num.replace(/[^0-9]/g, '')}`} className="underline underline-offset-2 font-medium">
                      {num}
                    </a>
                  </React.Fragment>
                ))}
              </div>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-4 pt-1 text-xs opacity-90">
            <span>You could also send one short message to a person you trust.</span>
            {onOpenHelp && (
              <button
                type="button"
                onClick={onOpenHelp}
                className="underline underline-offset-2 font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                Open Help now
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
