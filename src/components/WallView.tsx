import React from 'react';
import { HELPLINES } from '../data/content';
import { SupportWall } from './SupportWall';

interface WallViewProps {
  onOpenHelp: () => void;
}

export const WallView: React.FC<WallViewProps> = ({ onOpenHelp }) => {
  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-8">
      <div className="max-w-2xl space-y-2">
        <h1 className="font-display text-3xl sm:text-4xl font-normal">The Wall</h1>
        <p className="text-sm sm:text-base" style={{ color: 'var(--ink-muted)' }}>
          A quiet, anonymous peer space where you can set something down and receive gentle, human-sized reactions — never linked to your journal.
        </p>
      </div>

      <SupportWall onOpenHelp={onOpenHelp} />

      <div
        className="text-xs flex flex-wrap items-center gap-x-4 gap-y-1 tabular-nums pt-2"
        style={{ color: 'var(--ink-muted)' }}
      >
        {HELPLINES.map((h) => (
          <span key={h.name}>
            <strong>{h.name}:</strong> {h.numbers.join(' or ')}
          </span>
        ))}
      </div>
    </div>
  );
};
