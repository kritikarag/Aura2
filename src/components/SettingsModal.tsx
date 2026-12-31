import React, { useRef, useState } from 'react';
import { Download, Lock, RefreshCw, Share, Trash2, Upload, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import type { AuraState } from '../types';
import { exportBackupFile, hashPin, parseBackupFile } from '../utils/storage';

interface SettingsModalProps {
  open: boolean;
  state: AuraState;
  onClose: () => void;
  onUpdatePrefs: (patch: Partial<AuraState['prefs']>) => void;
  onRestoreState: (restored: AuraState) => void;
  onEraseEverything: () => void;
  onReplayOnboarding: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  state,
  onClose,
  onUpdatePrefs,
  onRestoreState,
  onEraseEverything,
  onReplayOnboarding,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  const [newPin, setNewPin] = useState('');
  const [pinMessage, setPinMessage] = useState('');

  const [backupPass, setBackupPass] = useState('');
  const [restorePass, setRestorePass] = useState('');
  const [pendingRestoreRaw, setPendingRestoreRaw] = useState<string | null>(null);
  const [backupMsg, setBackupMsg] = useState('');
  const [backupErr, setBackupErr] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [feedback, setFeedback] = useState('');
  const [feedbackSent, setFeedbackSent] = useState(false);
  const [confirmErase, setConfirmErase] = useState(false);

  if (!open) return null;

  const { prefs } = state;

  const handleSetPin = async () => {
    if (newPin.length < 4) {
      setPinMessage('Please choose at least 4 digits.');
      return;
    }
    const hashed = await hashPin(newPin);
    onUpdatePrefs({ pinHash: hashed });
    setNewPin('');
    setPinMessage('Privacy PIN turned on.');
  };

  const handleRemovePin = () => {
    onUpdatePrefs({ pinHash: undefined });
    setPinMessage('Privacy PIN removed.');
  };

  const handleExport = async () => {
    setBackupErr('');
    try {
      await exportBackupFile(state, backupPass);
      onUpdatePrefs({ lastExportDate: new Date().toISOString() });
      setBackupMsg(
        backupPass.trim().length >= 4
          ? 'Encrypted backup saved. Remember your passphrase — it cannot be recovered.'
          : 'Backup file saved to your device.'
      );
      setBackupPass('');
    } catch {
      setBackupErr('Could not save backup file.');
    }
  };

  const handleFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBackupErr('');
    setBackupMsg('');
    const text = await file.text();
    try {
      const restored = await parseBackupFile(text, restorePass);
      onRestoreState(restored);
      setBackupMsg('Backup restored on this device.');
      setPendingRestoreRaw(null);
      setRestorePass('');
    } catch (err) {
      if (err instanceof Error && err.message === 'PASSPHRASE_REQUIRED') {
        setPendingRestoreRaw(text);
        setBackupMsg('This backup is locked. Enter its passphrase below to restore.');
      } else {
        setBackupErr(err instanceof Error ? err.message : 'Could not restore that file.');
      }
    }
    e.target.value = '';
  };

  const handleUnlockRestore = async () => {
    if (!pendingRestoreRaw) return;
    setBackupErr('');
    try {
      const restored = await parseBackupFile(pendingRestoreRaw, restorePass);
      onRestoreState(restored);
      setPendingRestoreRaw(null);
      setRestorePass('');
      setBackupMsg('Locked backup unlocked and restored.');
    } catch (err) {
      setBackupErr(err instanceof Error ? err.message : 'Wrong passphrase.');
    }
  };

  const handleSendFeedback = (e: React.FormEvent) => {
    e.preventDefault();
    if (!feedback.trim()) return;
    setFeedback('');
    setFeedbackSent(true);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-xs p-0 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Settings and privacy"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl border p-6 sm:p-8 space-y-8"
        style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--ink)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-normal">Settings & privacy</h2>
            <p className="text-sm mt-0.5" style={{ color: 'var(--ink-muted)' }}>
              Your words stay on this device. Adjust how Aura looks, sounds, and keeps you private.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full border cursor-pointer shrink-0"
            style={{ borderColor: 'var(--border)', color: 'var(--ink-muted)' }}
            aria-label="Close settings"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Things Aura should keep in mind */}
        <section className="space-y-2">
          <label htmlFor="context-note" className="text-sm font-semibold block">
            Things Aura should keep in mind
          </label>
          <p className="text-xs" style={{ color: 'var(--ink-subtle)' }}>
            A short note like “I moved cities recently”. Sent only when you tap Reflect with Aura.
          </p>
          <textarea
            id="context-note"
            rows={2}
            maxLength={400}
            value={prefs.contextNote}
            onChange={(e) => onUpdatePrefs({ contextNote: e.target.value })}
            placeholder="Optional short background note..."
            className="w-full rounded-xl border p-3 text-sm focus:outline-none"
            style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--ink)' }}
          />
        </section>

        {/* Toggles */}
        <section className="divide-y border-y" style={{ borderColor: 'var(--border-subtle)' }}>
          <label className="py-4 flex items-center justify-between gap-4 cursor-pointer">
            <div>
              <p className="text-sm font-medium">Keep the screen still</p>
              <p className="text-xs" style={{ color: 'var(--ink-subtle)' }}>
                Stops breathing and transition motion across Aura.
              </p>
            </div>
            <input
              type="checkbox"
              checked={prefs.keepScreenStill}
              onChange={(e) => onUpdatePrefs({ keepScreenStill: e.target.checked })}
              className="h-5 w-5 accent-[var(--accent)]"
            />
          </label>
          <label className="py-4 flex items-center justify-between gap-4 cursor-pointer">
            <div>
              <p className="text-sm font-medium">Gentle sound in Calm exercises</p>
              <p className="text-xs" style={{ color: 'var(--ink-subtle)' }}>
                Soft waves and three quiet notes. Off by default.
              </p>
            </div>
            <input
              type="checkbox"
              checked={prefs.soundOn}
              onChange={(e) => onUpdatePrefs({ soundOn: e.target.checked })}
              className="h-5 w-5 accent-[var(--accent)]"
            />
          </label>
          <label className="py-4 flex items-center justify-between gap-4 cursor-pointer">
            <div>
              <p className="text-sm font-medium">Reading suggestions after an entry</p>
              <p className="text-xs" style={{ color: 'var(--ink-subtle)' }}>
                Matched locally on your device. Always silent when mood is Heavy.
              </p>
            </div>
            <input
              type="checkbox"
              checked={prefs.readingSuggestionsOn}
              onChange={(e) => onUpdatePrefs({ readingSuggestionsOn: e.target.checked })}
              className="h-5 w-5 accent-[var(--accent)]"
            />
          </label>
        </section>

        {/* Privacy PIN */}
        <section className="space-y-3">
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4" style={{ color: 'var(--ink-muted)' }} />
            <h3 className="text-sm font-semibold">Privacy PIN for a shared phone</h3>
          </div>
          <p className="text-xs" style={{ color: 'var(--ink-subtle)' }}>
            Keeps others from casually looking inside Aura. It does not encrypt your browser storage.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {prefs.pinHash ? (
              <button
                type="button"
                onClick={handleRemovePin}
                className="min-h-[42px] px-4 py-2 rounded-xl border text-sm font-medium cursor-pointer"
                style={{ borderColor: 'var(--border)', color: 'var(--ink)' }}
              >
                Remove PIN
              </button>
            ) : (
              <>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  value={newPin}
                  onChange={(e) => setNewPin(e.target.value.replace(/[^0-9]/g, ''))}
                  placeholder="4–6 digits"
                  className="min-h-[42px] w-36 rounded-xl border px-3 text-sm tabular-nums"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--ink)' }}
                />
                <button
                  type="button"
                  onClick={handleSetPin}
                  className="min-h-[42px] px-4 py-2 rounded-xl text-sm font-medium cursor-pointer"
                  style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
                >
                  Set PIN
                </button>
              </>
            )}
            {pinMessage && (
              <span className="text-xs" style={{ color: 'var(--accent)' }}>
                {pinMessage}
              </span>
            )}
          </div>
        </section>

        {/* Backup & Restore */}
        <section className="space-y-3">
          <h3 className="text-sm font-semibold">Backup & restore</h3>
          <p className="text-xs" style={{ color: 'var(--ink-subtle)' }}>
            Save a copy of your journal to your phone. Add a passphrase to lock it with encryption — a lost passphrase cannot be recovered.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="password"
              value={backupPass}
              onChange={(e) => setBackupPass(e.target.value)}
              placeholder="Optional passphrase (4+ chars)"
              className="min-h-[42px] flex-1 min-w-[200px] rounded-xl border px-3 text-sm"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--ink)' }}
            />
            <button
              type="button"
              onClick={handleExport}
              className="min-h-[42px] px-4 py-2 rounded-xl text-sm font-medium inline-flex items-center gap-2 cursor-pointer"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
            >
              <Download className="h-4 w-4" />
              <span>Save backup</span>
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[42px] px-4 py-2 rounded-xl border text-sm font-medium inline-flex items-center gap-2 cursor-pointer"
              style={{ borderColor: 'var(--border)', color: 'var(--ink)' }}
            >
              <Upload className="h-4 w-4" />
              <span>Restore</span>
            </button>
            <input ref={fileInputRef} type="file" accept=".json" className="hidden" onChange={handleFilePick} />
          </div>
          {pendingRestoreRaw && (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <input
                type="password"
                value={restorePass}
                onChange={(e) => setRestorePass(e.target.value)}
                placeholder="Enter backup passphrase"
                className="min-h-[42px] flex-1 rounded-xl border px-3 text-sm"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--ink)' }}
              />
              <button
                type="button"
                onClick={handleUnlockRestore}
                className="min-h-[42px] px-4 py-2 rounded-xl text-sm font-medium cursor-pointer"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
              >
                Unlock & restore
              </button>
            </div>
          )}
          {backupMsg && <p className="text-xs" style={{ color: 'var(--accent)' }}>{backupMsg}</p>}
          {backupErr && <p className="text-xs" style={{ color: 'var(--crisis-ink)' }}>{backupErr}</p>}
        </section>

        {/* Install as app */}
        {!isInstalled && (
          <section className="space-y-2">
            <h3 className="text-sm font-semibold">Install as an app</h3>
            <p className="text-xs" style={{ color: 'var(--ink-subtle)' }}>
              Put Aura on your home screen so your journal and Calm exercises open offline.
            </p>
            {isInstallable ? (
              <button
                type="button"
                onClick={install}
                className="min-h-[42px] px-4 py-2 rounded-xl border text-sm font-medium inline-flex items-center gap-2 cursor-pointer"
                style={{ borderColor: 'var(--border)', color: 'var(--ink)' }}
              >
                <Download className="h-4 w-4" />
                <span>Install Aura</span>
              </button>
            ) : isIOS ? (
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => setShowIOSGuide((v) => !v)}
                  className="min-h-[42px] px-4 py-2 rounded-xl border text-sm font-medium inline-flex items-center gap-2 cursor-pointer"
                  style={{ borderColor: 'var(--border)', color: 'var(--ink)' }}
                >
                  <Share className="h-4 w-4" />
                  <span>How to install on iPhone / iPad</span>
                </button>
                {showIOSGuide && (
                  <p className="text-xs p-3 rounded-xl" style={{ backgroundColor: 'var(--surface-muted)', color: 'var(--ink-muted)' }}>
                    Tap the <strong>Share</strong> button in Safari, scroll down, and tap <strong>Add to Home Screen</strong>.
                  </p>
                )}
              </div>
            ) : (
              <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                Use your browser’s menu and choose “Install app” or “Add to Home screen”.
              </p>
            )}
          </section>
        )}

        {/* Feedback (never sends journal) */}
        <section className="space-y-2">
          <h3 className="text-sm font-semibold">Share feedback</h3>
          <p className="text-xs" style={{ color: 'var(--ink-subtle)' }}>
            This note never sends your journal, mood scores, or My Story.
          </p>
          {feedbackSent ? (
            <p className="text-xs" style={{ color: 'var(--accent)' }}>
              Thank you. Your note was recorded locally for this preview.
            </p>
          ) : (
            <form onSubmit={handleSendFeedback} className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={feedback}
                onChange={(e) => setFeedback(e.target.value)}
                placeholder="What feels calm, confusing, or missing?"
                className="min-h-[42px] flex-1 rounded-xl border px-3 text-sm"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--ink)' }}
              />
              <button
                type="submit"
                className="min-h-[42px] px-4 py-2 rounded-xl border text-sm font-medium cursor-pointer"
                style={{ borderColor: 'var(--border)', color: 'var(--ink)' }}
              >
                Send note
              </button>
            </form>
          )}
        </section>

        {/* Replay intro + Erase everything */}
        <section className="pt-4 border-t flex flex-wrap items-center justify-between gap-4" style={{ borderColor: 'var(--border-subtle)' }}>
          <button
            type="button"
            onClick={() => {
              onClose();
              onReplayOnboarding();
            }}
            className="min-h-[42px] px-4 py-2 rounded-xl border text-sm inline-flex items-center gap-2 cursor-pointer"
            style={{ borderColor: 'var(--border)', color: 'var(--ink-muted)' }}
          >
            <RefreshCw className="h-4 w-4" />
            <span>Replay first visit</span>
          </button>

          {!confirmErase ? (
            <button
              type="button"
              onClick={() => setConfirmErase(true)}
              className="min-h-[42px] px-4 py-2 rounded-xl text-sm inline-flex items-center gap-2 cursor-pointer"
              style={{ color: 'var(--crisis-ink)' }}
            >
              <Trash2 className="h-4 w-4" />
              <span>Erase everything</span>
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmErase(false)}
                className="min-h-[40px] px-3 rounded-xl border text-xs cursor-pointer"
                style={{ borderColor: 'var(--border)' }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmErase(false);
                  onClose();
                  onEraseEverything();
                }}
                className="min-h-[40px] px-4 rounded-xl text-xs font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--crisis-ink)', color: '#fff' }}
              >
                Yes, erase all data
              </button>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
