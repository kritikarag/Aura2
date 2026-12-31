import type { AuraState } from '../types';
import { createInitialState } from '../data/content';

const STORAGE_KEY = 'aura_local_state_v1';

export function loadAuraState(): AuraState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw) as Partial<AuraState>;
    const initial = createInitialState();
    return {
      prefs: { ...initial.prefs, ...(parsed.prefs ?? {}) },
      entries: Array.isArray(parsed.entries) ? parsed.entries : initial.entries,
      pausePlan: { ...initial.pausePlan, ...(parsed.pausePlan ?? {}) },
      therapy: {
        lastSessionDate: parsed.therapy?.lastSessionDate ?? initial.therapy.lastSessionDate,
        nextSessionDate: parsed.therapy?.nextSessionDate ?? initial.therapy.nextSessionDate,
        toSay: Array.isArray(parsed.therapy?.toSay) ? parsed.therapy.toSay : initial.therapy.toSay,
        sessions: Array.isArray(parsed.therapy?.sessions) ? parsed.therapy.sessions : initial.therapy.sessions,
      },
      story: { ...initial.story, ...(parsed.story ?? {}) },
      checkIns: Array.isArray(parsed.checkIns) ? parsed.checkIns : [],
      bodyLogs: Array.isArray(parsed.bodyLogs) ? parsed.bodyLogs : initial.bodyLogs,
    };
  } catch {
    return createInitialState();
  }
}

export function saveAuraState(state: AuraState) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage quota full or blocked
  }
}

export function clearAuraState() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
}

// Simple SHA-256 hash for optional local PIN screen (privacy screen only, NOT journal encryption)
export async function hashPin(pin: string): Promise<string> {
  const buf = new TextEncoder().encode(`aura-pin:${pin}`);
  const digest = await crypto.subtle.digest('SHA-256', buf);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

// Passphrase-locked backup encryption using Web Crypto AES-GCM
async function deriveKey(passphrase: string, salt: Uint8Array): Promise<CryptoKey> {
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: salt as BufferSource, iterations: 100000, hash: 'SHA-256' },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

const toB64 = (arr: Uint8Array) => btoa(String.fromCharCode(...arr));
const fromB64 = (str: string) => Uint8Array.from(atob(str), (c) => c.charCodeAt(0));

export async function exportBackupFile(state: AuraState, passphrase?: string) {
  let content = '';
  let filename = `aura-backup-${new Date().toISOString().slice(0, 10)}.json`;

  if (passphrase && passphrase.trim().length >= 4) {
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const key = await deriveKey(passphrase.trim(), salt);
    const plaintext = new TextEncoder().encode(JSON.stringify(state));
    const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plaintext);
    content = JSON.stringify({
      auraBackup: true,
      encrypted: true,
      salt: toB64(salt),
      iv: toB64(iv),
      data: toB64(new Uint8Array(ciphertext)),
    });
    filename = `aura-locked-backup-${new Date().toISOString().slice(0, 10)}.json`;
  } else {
    content = JSON.stringify({ auraBackup: true, encrypted: false, data: state }, null, 2);
  }

  const blob = new Blob([content], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function parseBackupFile(rawText: string, passphrase?: string): Promise<AuraState> {
  const parsed = JSON.parse(rawText);
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('This does not look like an Aura backup file.');
  }
  if (parsed.encrypted) {
    if (!passphrase || !passphrase.trim()) {
      throw new Error('PASSPHRASE_REQUIRED');
    }
    try {
      const salt = fromB64(parsed.salt);
      const iv = fromB64(parsed.iv);
      const ciphertext = fromB64(parsed.data);
      const key = await deriveKey(passphrase.trim(), salt);
      const decrypted = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ciphertext);
      return JSON.parse(new TextDecoder().decode(decrypted)) as AuraState;
    } catch {
      throw new Error('Could not unlock this backup. Please check your passphrase.');
    }
  }
  return (parsed.auraBackup ? parsed.data : parsed) as AuraState;
}

export function countCalmMomentsThisWeek(timestamps: string[]): number {
  const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  return timestamps.filter((iso) => new Date(iso).getTime() >= weekAgo).length;
}

export function formatShortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });
}
