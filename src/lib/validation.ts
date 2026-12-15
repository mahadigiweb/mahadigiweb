export function normalizeIndianPhone(raw: string): string {
  const digits = (raw || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits.slice(2);
  }
  if (digits.length === 11 && digits.startsWith('0')) {
    return digits.slice(1);
  }
  return digits;
}

export function validateIndianPhone(raw: string): boolean {
  const normalized = normalizeIndianPhone(raw);
  return /^[6-9]\d{9}$/.test(normalized);
}

export function validateEmailAddress(raw: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test((raw || '').trim());
}

export function containsSuspiciousSpamText(text: string): boolean {
  const s = (text || '').trim();
  if (!s) return false;
  if (/(https?:\/\/|www\.|<script|<\/script|javascript:)/i.test(s)) return true;
  if (/(.)\1{7,}/.test(s)) return true;
  return false;
}

export type SpamGuardFailure = 'bot' | 'too_fast' | 'cooldown' | 'hourly_limit';

export function checkSpamProtection(options: {
  key: string;
  honeypotValue: string;
  formOpenedAt: number;
  minDwellMs?: number;
  cooldownMs?: number;
  maxPerHour?: number;
}): { ok: true } | { ok: false; reason: SpamGuardFailure; retryAfterSec?: number } {
  if (options.honeypotValue.trim().length > 0) {
    return { ok: false, reason: 'bot' };
  }

  const minDwell = options.minDwellMs ?? 1500;
  if (Date.now() - options.formOpenedAt < minDwell) {
    return { ok: false, reason: 'too_fast' };
  }

  if (typeof window === 'undefined') return { ok: true };

  try {
    const storageKey = `mahadigiweb_spam_guard_${options.key}`;
    const raw = window.localStorage.getItem(storageKey);
    const now = Date.now();
    const oneHourAgo = now - 60 * 60 * 1000;
    const timestamps: number[] = raw
      ? (JSON.parse(raw) as unknown[])
          .map((n) => Number(n))
          .filter((n) => Number.isFinite(n) && n > oneHourAgo)
      : [];

    const cooldownMs = options.cooldownMs ?? 30_000;
    const last = timestamps[timestamps.length - 1];
    if (last && now - last < cooldownMs) {
      return {
        ok: false,
        reason: 'cooldown',
        retryAfterSec: Math.ceil((cooldownMs - (now - last)) / 1000),
      };
    }

    const maxPerHour = options.maxPerHour ?? 6;
    if (timestamps.length >= maxPerHour) {
      return { ok: false, reason: 'hourly_limit' };
    }
  } catch {
    // Ignore storage read restrictions
  }

  return { ok: true };
}

export function recordSpamGuardSubmission(key: string): void {
  if (typeof window === 'undefined') return;
  try {
    const storageKey = `mahadigiweb_spam_guard_${key}`;
    const raw = window.localStorage.getItem(storageKey);
    const now = Date.now();
    const oneHourAgo = now - 60 * 60 * 1000;
    const timestamps: number[] = raw
      ? (JSON.parse(raw) as unknown[])
          .map((n) => Number(n))
          .filter((n) => Number.isFinite(n) && n > oneHourAgo)
      : [];
    timestamps.push(now);
    window.localStorage.setItem(storageKey, JSON.stringify(timestamps));
  } catch {
    // Ignore storage write restrictions
  }
}
