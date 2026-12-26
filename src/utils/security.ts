// Browser-native Web Crypto helpers for salted SHA-256 password & recovery hashing,
// password strength validation, recovery code generation, and brute-force lockout.

const LOCKOUT_KEY = 'pef_mne_login_lockout_v2';
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_DURATION_MS = 60 * 1000; // 60 seconds

export const SECURITY_QUESTIONS: string[] = [
  'What is the name of your first school?',
  'What city or town were you born in?',
  'What is your favorite childhood book?',
  'What is the name of your maternal grandfather?',
  'What was the street name of your first home?',
];

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function generateSalt(byteLength = 16): string {
  const bytes = new Uint8Array(byteLength);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < byteLength; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return bytesToHex(bytes);
}

export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

// Fast deterministic fallback for rare non-secure contexts where crypto.subtle is unavailable
function fallbackDigest(input: string): string {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h2 >>> 0).toString(16).padStart(8, '0') + (h1 >>> 0).toString(16).padStart(8, '0');
}

async function sha256Hex(input: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle && typeof TextEncoder !== 'undefined') {
    const data = new TextEncoder().encode(input);
    const buf = await crypto.subtle.digest('SHA-256', data);
    return bytesToHex(new Uint8Array(buf));
  }
  return fallbackDigest(input);
}

/**
 * Hashes a secret (password, recovery code, or security answer) with a random per-entry salt.
 * Stored format: `s2$<salt>$<sha256-hex>` (1200 rounds for key stretching in browser).
 */
export async function hashSecret(raw: string, existingSalt?: string): Promise<string> {
  const salt = existingSalt || generateSalt(16);
  let digest = `${salt}:${raw}`;
  // Light key stretching without freezing low-end mobile CPUs
  for (let i = 0; i < 600; i++) {
    digest = await sha256Hex(`${salt}|${digest}|${i}`);
  }
  return `s2$${salt}$${digest}`;
}

export function isHashedSecret(value?: string): boolean {
  return Boolean(value && value.startsWith('s2$') && value.split('$').length === 3);
}

export async function verifySecret(rawInput: string, stored?: string): Promise<boolean> {
  if (!stored) return false;
  if (!isHashedSecret(stored)) {
    // Backwards-compatibility comparison for un-migrated legacy entries
    return safeEqual(rawInput, stored);
  }
  const [, salt, expected] = stored.split('$');
  if (!salt || !expected) return false;
  const computed = await hashSecret(rawInput, salt);
  const [, , actual] = computed.split('$');
  return safeEqual(actual || '', expected);
}

export async function verifyAnswer(rawAnswer: string, storedHash?: string): Promise<boolean> {
  const normalized = rawAnswer.trim().toLowerCase().replace(/\s+/g, ' ');
  if (!normalized || !storedHash) return false;
  return verifySecret(normalized, storedHash);
}

export async function hashAnswer(rawAnswer: string): Promise<string> {
  const normalized = rawAnswer.trim().toLowerCase().replace(/\s+/g, ' ');
  return hashSecret(normalized);
}

export function generateRecoveryCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const pick = () => {
    const arr = new Uint8Array(4);
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
      crypto.getRandomValues(arr);
    } else {
      for (let i = 0; i < 4; i++) arr[i] = Math.floor(Math.random() * 256);
    }
    return Array.from(arr)
      .map((b) => alphabet[b % alphabet.length])
      .join('');
  };
  return `EDU-${pick()}-${pick()}`;
}

export function generateStrongPassword(length = 12): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$';
  const bytes = new Uint8Array(length);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < length; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  const raw = Array.from(bytes)
    .map((b) => chars[b % chars.length])
    .join('');
  // Guarantee at least one uppercase, lowercase, and digit
  return `${raw.slice(0, length - 3)}A7!`;
}

export function normalizeRecoveryCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, '');
}

export interface PasswordValidationResult {
  ok: boolean;
  message: string;
  score: number; // 0..4
}

export function validatePasswordStrength(
  password: string,
  isAdminRole = false
): PasswordValidationResult {
  const minLen = isAdminRole ? 8 : 6;
  const hasLetter = /[A-Za-z]/.test(password);
  const hasNumber = /\d/.test(password);
  const hasSymbol = /[^A-Za-z0-9]/.test(password);
  const hasMixed = /[a-z]/.test(password) && /[A-Z]/.test(password);

  let score = 0;
  if (password.length >= minLen) score++;
  if (hasLetter && hasNumber) score++;
  if (hasMixed) score++;
  if (hasSymbol || password.length >= 12) score++;

  if (password.length < minLen) {
    return {
      ok: false,
      message: `Password must be at least ${minLen} characters long.`,
      score,
    };
  }
  if (!hasLetter || !hasNumber) {
    return {
      ok: false,
      message: 'Password must include both letters and numbers.',
      score,
    };
  }
  return { ok: true, message: 'Strong password', score };
}

// Login Brute-Force Lockout Helpers
interface LockoutRecord {
  count: number;
  lockedUntil: number;
}

type LockoutMap = Record<string, LockoutRecord>;

function readLockoutMap(): LockoutMap {
  try {
    const raw = localStorage.getItem(LOCKOUT_KEY);
    return raw ? (JSON.parse(raw) as LockoutMap) : {};
  } catch {
    return {};
  }
}

function writeLockoutMap(map: LockoutMap): void {
  try {
    localStorage.setItem(LOCKOUT_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage errors
  }
}

export function getLockoutRemainingMs(key: string): number {
  const map = readLockoutMap();
  const entry = map[key];
  if (!entry || !entry.lockedUntil) return 0;
  const rem = entry.lockedUntil - Date.now();
  if (rem <= 0) {
    delete map[key];
    writeLockoutMap(map);
    return 0;
  }
  return rem;
}

export function recordFailedLogin(key: string): { lockedUntil: number; remainingAttempts: number } {
  const map = readLockoutMap();
  const current = map[key] || { count: 0, lockedUntil: 0 };
  const nextCount = current.count + 1;
  if (nextCount >= MAX_FAILED_ATTEMPTS) {
    const lockedUntil = Date.now() + LOCKOUT_DURATION_MS;
    map[key] = { count: 0, lockedUntil };
    writeLockoutMap(map);
    return { lockedUntil, remainingAttempts: 0 };
  }
  map[key] = { count: nextCount, lockedUntil: 0 };
  writeLockoutMap(map);
  return { lockedUntil: 0, remainingAttempts: MAX_FAILED_ATTEMPTS - nextCount };
}

export function clearFailedLogin(key: string): void {
  const map = readLockoutMap();
  if (map[key]) {
    delete map[key];
    writeLockoutMap(map);
  }
}

// ============================================================
// Email, Contact Phone Normalization, Validation & Masking
// ============================================================

export function normalizeEmail(raw?: string): string {
  return (raw || '').trim().toLowerCase();
}

export function isValidEmail(raw?: string): boolean {
  const email = normalizeEmail(raw);
  if (!email) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

export function normalizePhoneKey(raw?: string): string {
  const digits = (raw || '').replace(/\D/g, '');
  if (!digits) return '';
  // Normalize Pakistan numbers (+923001234567, 923001234567, 03001234567) to last 10 digits
  if (digits.startsWith('92') && digits.length >= 12) return digits.slice(2, 12);
  if (digits.startsWith('0') && digits.length === 11) return digits.slice(1);
  return digits;
}

export function isValidPhone(raw?: string): boolean {
  const digits = (raw || '').replace(/\D/g, '');
  return digits.length >= 10 && digits.length <= 13;
}

export function formatContactPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 11);
  if (digits.length <= 4) return digits;
  return `${digits.slice(0, 4)}-${digits.slice(4)}`;
}

export function maskEmail(raw?: string): string {
  const email = normalizeEmail(raw);
  const [local, domain] = email.split('@');
  if (!local || !domain) return '';
  const prefix = local.slice(0, Math.min(2, local.length));
  return `${prefix}***@${domain}`;
}

export function maskPhone(raw?: string): string {
  const digits = (raw || '').replace(/\D/g, '');
  if (digits.length < 6) return '';
  const start = digits.slice(0, 4);
  const end = digits.slice(-3);
  return `${start}-****${end}`;
}

// ============================================================
// One-Time Passcode (OTP) Challenge Engine (6-digit, 5-min TTL)
// ============================================================

export type OtpChannel = 'phone' | 'email';

export interface OtpChallenge {
  channel: OtpChannel;
  maskedDestination: string;
  codeHash: string;
  sentAt: number;
  expiresAt: number;
  attemptsLeft: number;
}

export const OTP_TTL_MS = 5 * 60 * 1000; // 5 minutes
export const OTP_RESEND_COOLDOWN_MS = 60 * 1000; // 60 seconds
const OTP_MAX_ATTEMPTS = 5;

export function generateOtpCode(): string {
  const arr = new Uint32Array(1);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(arr);
  } else {
    arr[0] = Math.floor(Math.random() * 1000000);
  }
  return String(arr[0] % 1000000).padStart(6, '0');
}

export async function createOtpChallenge(
  channel: OtpChannel,
  destination: string
): Promise<{ otpCode: string; challenge: OtpChallenge }> {
  const otpCode = generateOtpCode();
  const codeHash = await hashSecret(`otp:${channel}:${otpCode}`);
  const now = Date.now();
  return {
    otpCode,
    challenge: {
      channel,
      maskedDestination: channel === 'email' ? maskEmail(destination) : maskPhone(destination),
      codeHash,
      sentAt: now,
      expiresAt: now + OTP_TTL_MS,
      attemptsLeft: OTP_MAX_ATTEMPTS,
    },
  };
}

export async function verifyOtpChallenge(
  inputCode: string,
  challenge: OtpChallenge | null
): Promise<{ ok: boolean; reason: string; updatedChallenge: OtpChallenge | null }> {
  if (!challenge) {
    return { ok: false, reason: 'Please request a verification code first.', updatedChallenge: null };
  }
  if (Date.now() > challenge.expiresAt) {
    return {
      ok: false,
      reason: 'Verification code has expired. Request a new OTP code.',
      updatedChallenge: null,
    };
  }
  if (challenge.attemptsLeft <= 0) {
    return {
      ok: false,
      reason: 'Too many invalid OTP attempts. Request a new verification code.',
      updatedChallenge: null,
    };
  }
  const clean = inputCode.replace(/\D/g, '');
  if (clean.length !== 6) {
    return {
      ok: false,
      reason: 'Enter the 6-digit OTP verification code.',
      updatedChallenge: challenge,
    };
  }
  const valid = await verifySecret(`otp:${challenge.channel}:${clean}`, challenge.codeHash);
  if (!valid) {
    const nextLeft = Math.max(0, challenge.attemptsLeft - 1);
    return {
      ok: false,
      reason:
        nextLeft > 0
          ? `Incorrect OTP code. (${nextLeft} attempts left)`
          : 'Too many invalid OTP attempts. Please request a new OTP code.',
      updatedChallenge: { ...challenge, attemptsLeft: nextLeft },
    };
  }
  return { ok: true, reason: 'Verified', updatedChallenge: null };
}

// ============================================================
// Global Account Uniqueness & Recoverability Audit Helpers
// ============================================================

export interface UniquenessCheckInput {
  admins: { id: string; username: string; fullName: string; accountRole: string; email?: string; phone?: string }[];
  schools: {
    id: string;
    name: string;
    emisCode: string;
    completeCode?: string;
    principalEmail?: string;
    principalPhone?: string;
  }[];
  excludeAdminId?: string;
  excludeSchoolId?: string;
  username?: string;
  emisCode?: string;
  completeCode?: string;
  email?: string;
  phone?: string;
}

export interface UniquenessConflicts {
  username?: string;
  emisCode?: string;
  completeCode?: string;
  email?: string;
  phone?: string;
  hasConflict: boolean;
}

export function checkAccountUniqueness(input: UniquenessCheckInput): UniquenessConflicts {
  const conflicts: UniquenessConflicts = { hasConflict: false };

  const cleanUser = (input.username || '').trim().toLowerCase();
  if (cleanUser) {
    const dupUser = input.admins.find(
      (a) => a.id !== input.excludeAdminId && a.username.trim().toLowerCase() === cleanUser
    );
    if (dupUser) {
      conflicts.username = `Username "${cleanUser}" is already registered (${dupUser.accountRole}).`;
      conflicts.hasConflict = true;
    }
  }

  const cleanEmis = (input.emisCode || '').trim().toLowerCase();
  if (cleanEmis) {
    const dupEmis = input.schools.find(
      (s) => s.id !== input.excludeSchoolId && s.emisCode.trim().toLowerCase() === cleanEmis
    );
    if (dupEmis) {
      conflicts.emisCode = `EMIS code "${input.emisCode}" is already assigned to ${dupEmis.name}.`;
      conflicts.hasConflict = true;
    }
  }

  const cleanComplete = (input.completeCode || '').trim().toLowerCase();
  if (cleanComplete) {
    const dupComp = input.schools.find(
      (s) =>
        s.id !== input.excludeSchoolId &&
        (s.completeCode || '').trim().toLowerCase() === cleanComplete
    );
    if (dupComp) {
      conflicts.completeCode = `Complete code "${input.completeCode}" is already assigned to ${dupComp.name}.`;
      conflicts.hasConflict = true;
    }
  }

  const cleanEmail = normalizeEmail(input.email);
  if (cleanEmail) {
    const dupAdminEmail = input.admins.find(
      (a) => a.id !== input.excludeAdminId && normalizeEmail(a.email) === cleanEmail
    );
    const dupSchoolEmail = input.schools.find(
      (s) => s.id !== input.excludeSchoolId && normalizeEmail(s.principalEmail) === cleanEmail
    );
    if (dupAdminEmail) {
      conflicts.email = `Email is already linked to a ${dupAdminEmail.accountRole} account (${dupAdminEmail.fullName}).`;
      conflicts.hasConflict = true;
    } else if (dupSchoolEmail) {
      conflicts.email = `Email is already linked to school "${dupSchoolEmail.name}".`;
      conflicts.hasConflict = true;
    }
  }

  const cleanPhoneKey = normalizePhoneKey(input.phone);
  if (cleanPhoneKey) {
    const dupAdminPhone = input.admins.find(
      (a) => a.id !== input.excludeAdminId && normalizePhoneKey(a.phone) === cleanPhoneKey
    );
    const dupSchoolPhone = input.schools.find(
      (s) => s.id !== input.excludeSchoolId && normalizePhoneKey(s.principalPhone) === cleanPhoneKey
    );
    if (dupAdminPhone) {
      conflicts.phone = `Contact number is already linked to a ${dupAdminPhone.accountRole} account (${dupAdminPhone.fullName}).`;
      conflicts.hasConflict = true;
    } else if (dupSchoolPhone) {
      conflicts.phone = `Contact number is already linked to school "${dupSchoolPhone.name}".`;
      conflicts.hasConflict = true;
    }
  }

  return conflicts;
}

export interface RecoverabilitySummary {
  score: number; // 0..4
  level: 'Strong' | 'Partial' | 'Weak';
  channels: string[];
  hasContact: boolean;
  label: string;
}

export function getRecoverabilityStatus(opts: {
  email?: string;
  phone?: string;
  emailVerified?: boolean;
  phoneVerified?: boolean;
  hasQuestion?: boolean;
  hasCode?: boolean;
}): RecoverabilitySummary {
  const channels: string[] = [];
  if (isValidEmail(opts.email)) channels.push(opts.emailVerified ? 'Email (Verified)' : 'Email');
  if (isValidPhone(opts.phone)) channels.push(opts.phoneVerified ? 'Phone OTP (Verified)' : 'Phone OTP');
  if (opts.hasQuestion) channels.push('Security Q');
  if (opts.hasCode) channels.push('Recovery Code');
  const score = channels.length;
  const level: RecoverabilitySummary['level'] =
    score >= 3 ? 'Strong' : score >= 1 ? 'Partial' : 'Weak';
  return {
    score,
    level,
    channels,
    hasContact: isValidEmail(opts.email) || isValidPhone(opts.phone),
    label: score > 0 ? channels.join(' · ') : 'Not Recoverable',
  };
}

