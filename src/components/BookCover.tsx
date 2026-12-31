import React, { useState } from 'react';
import { BookOpen } from 'lucide-react';

interface BookCoverProps {
  title: string;
  author: string;
  coverUrl?: string;
  accentTone?: string;
  className?: string;
  compact?: boolean;
}

export const BookCover: React.FC<BookCoverProps> = ({
  title,
  author,
  coverUrl,
  accentTone = '#1c7c6a',
  className = '',
  compact = false,
}) => {
  const [failed, setFailed] = useState(false);
  const showImage = Boolean(coverUrl) && !failed;

  return (
    <div
      className={`relative overflow-hidden rounded-xl shadow-md border border-black/10 select-none ${
        compact ? 'aspect-[2/3] w-20 shrink-0' : 'aspect-[2/3] w-full'
      } ${className}`}
      style={{ backgroundColor: accentTone }}
    >
      {showImage ? (
        <img
          src={coverUrl}
          alt={`${title} book cover`}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
      ) : (
        <div className="h-full w-full p-3.5 flex flex-col justify-between text-white relative">
          {/* Subtle decorative clothbound spine highlight */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 w-2 bg-white/15"
          />
          <BookOpen className={compact ? 'h-3.5 w-3.5 opacity-80' : 'h-4 w-4 opacity-80'} />
          <div className="space-y-1">
            <p className={`font-display leading-snug ${compact ? 'text-[11px] line-clamp-3' : 'text-sm sm:text-base line-clamp-4'}`}>
              {title}
            </p>
            {!compact && <p className="text-[11px] opacity-85 line-clamp-1">{author}</p>}
          </div>
        </div>
      )}
      {/* Delicate light sheen along spine */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 w-1.5 bg-gradient-to-r from-white/25 to-transparent"
      />
    </div>
  );
};
