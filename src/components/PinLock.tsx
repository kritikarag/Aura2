import React, { useState } from 'react';
import { Lock } from 'lucide-react';
import { hashPin } from '../utils/storage';

interface PinLockProps {
  expectedHash: string;
  onUnlock: () => void;
}

export const PinLock: React.FC<PinLockProps> = ({ expectedHash, onUnlock }) => {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const hashed = await hashPin(pin);
    if (hashed === expectedHash) {
      setError('');
      onUnlock();
    } else {
      setError('That PIN did not match. Please try again.');
      setPin('');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-6"
      style={{ backgroundColor: 'var(--bg)', color: 'var(--ink)' }}
    >
      <div className="aura-card w-full max-w-sm p-8 space-y-6 text-center">
        <div
          className="h-12 w-12 rounded-2xl mx-auto flex items-center justify-center"
          style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
        >
          <Lock className="h-5 w-5" />
        </div>
        <div className="space-y-1.5">
          <h1 className="font-display text-2xl font-normal">Aura is locked</h1>
          <p className="text-sm" style={{ color: 'var(--ink-muted)' }}>
            Enter your 4-digit privacy PIN to open your journal.
          </p>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <input
            type="password"
            inputMode="numeric"
            maxLength={6}
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/[^0-9]/g, ''))}
            placeholder="••••"
            autoFocus
            className="w-full h-12 rounded-xl border text-center text-2xl tracking-[0.4em] tabular-nums focus:outline-none"
            style={{
              backgroundColor: 'var(--bg)',
              borderColor: 'var(--border)',
              color: 'var(--ink)',
            }}
            aria-label="Privacy PIN"
          />
          {error && (
            <p className="text-xs" style={{ color: 'var(--crisis-ink)' }}>
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={pin.length < 4}
            className="w-full min-h-[44px] rounded-xl font-medium text-sm cursor-pointer disabled:opacity-40"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
          >
            Unlock
          </button>
        </form>
        <p className="text-xs" style={{ color: 'var(--ink-subtle)' }}>
          The PIN keeps others from casually opening Aura on a shared phone. It does not encrypt device storage.
        </p>
      </div>
    </div>
  );
};
