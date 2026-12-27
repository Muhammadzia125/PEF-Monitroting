import 'dotenv/config';
import crypto from 'crypto';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

type OtpChannel = 'email' | 'phone';
type OtpPurpose = 'verify_account' | 'reset_password';

interface StoredOtpChallenge {
  id: string;
  channel: OtpChannel;
  destinationKey: string;
  maskedDestination: string;
  salt: string;
  codeHash: string;
  createdAt: number;
  expiresAt: number;
  attemptsLeft: number;
}

const OTP_TTL_MS = 5 * 60 * 1000; // 5 minutes
const OTP_RESEND_COOLDOWN_MS = 60 * 1000; // 60 seconds
const OTP_MAX_VERIFY_ATTEMPTS = 5;
const RATE_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const MAX_SENDS_PER_DEST = 5;
const MAX_SENDS_PER_IP = 15;

const challenges = new Map<string, StoredOtpChallenge>();
const destSendHistory = new Map<string, number[]>();
const ipSendHistory = new Map<string, number[]>();

// Periodic cleanup of expired OTP challenges and stale rate-limit windows
setInterval(() => {
  const now = Date.now();
  for (const [id, ch] of challenges.entries()) {
    if (now > ch.expiresAt) challenges.delete(id);
  }
  for (const [key, list] of destSendHistory.entries()) {
    const fresh = list.filter((ts) => now - ts < RATE_WINDOW_MS);
    if (fresh.length === 0) destSendHistory.delete(key);
    else destSendHistory.set(key, fresh);
  }
  for (const [key, list] of ipSendHistory.entries()) {
    const fresh = list.filter((ts) => now - ts < RATE_WINDOW_MS);
    if (fresh.length === 0) ipSendHistory.delete(key);
    else ipSendHistory.set(key, fresh);
  }
}, 60 * 1000).unref();

function isValidEmail(raw: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(raw);
}

function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

function normalizePhoneE164(raw: string): string | null {
  const trimmed = raw.trim();
  const digits = trimmed.replace(/\D/g, '');
  if (digits.length < 10 || digits.length > 13) return null;
  if (trimmed.startsWith('+')) return `+${digits}`;
  // Pakistan local mobile format: 03XXXXXXXXX -> +923XXXXXXXXX
  if (digits.startsWith('0') && digits.length === 11) return `+92${digits.slice(1)}`;
  if (digits.startsWith('92') && digits.length === 12) return `+${digits}`;
  if (digits.length === 10 && digits.startsWith('3')) return `+92${digits}`;
  return `+${digits}`;
}

function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!local || !domain) return '';
  return `${local.slice(0, Math.min(2, local.length))}***@${domain}`;
}

function maskPhone(e164: string): string {
  const digits = e164.replace(/\D/g, '');
  if (digits.length < 6) return '***';
  return `+${digits.slice(0, 4)}****${digits.slice(-3)}`;
}

function hashOtp(code: string, salt: string): string {
  return crypto.scryptSync(`otp:${code}`, salt, 32).toString('hex');
}

function safeHexEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'hex');
  const bufB = Buffer.from(b, 'hex');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function getClientIp(req: Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) return fwd.split(',')[0].trim();
  return req.socket.remoteAddress || 'unknown';
}

function getGatewayStatus() {
  const resendKey = (process.env.RESEND_API_KEY || '').trim();
  const brevoKey = (process.env.BREVO_API_KEY || '').trim();
  const emailFrom = (process.env.OTP_EMAIL_FROM || '').trim();

  const twilioSid = (process.env.TWILIO_ACCOUNT_SID || '').trim();
  const twilioToken = (process.env.TWILIO_AUTH_TOKEN || '').trim();
  const twilioFrom = (process.env.TWILIO_FROM_NUMBER || '').trim();
  const twilioWaFrom = (process.env.TWILIO_WHATSAPP_FROM || '').trim();

  const emailProvider: 'resend' | 'brevo' | 'none' = resendKey
    ? 'resend'
    : brevoKey && emailFrom
    ? 'brevo'
    : 'none';

  const smsProvider: 'twilio_sms' | 'twilio_whatsapp' | 'none' =
    twilioSid && twilioToken && twilioFrom
      ? 'twilio_sms'
      : twilioSid && twilioToken && twilioWaFrom
      ? 'twilio_whatsapp'
      : 'none';

  return {
    emailConfigured: emailProvider !== 'none',
    emailProvider,
    smsConfigured: smsProvider !== 'none',
    smsProvider,
  };
}

async function sendEmailOtp(
  email: string,
  code: string,
  purpose: OtpPurpose,
  provider: 'resend' | 'brevo'
): Promise<void> {
  const safeCode = code.replace(/\D/g, '').slice(0, 6);
  const subject =
    purpose === 'reset_password'
      ? 'Monitoring PEF — Password Reset OTP'
      : 'Monitoring PEF — Account Confirmation OTP';
  const actionText =
    purpose === 'reset_password'
      ? 'reset your account password'
      : 'confirm and verify your account';
  const textBody = `Your Monitoring PEF verification code is: ${safeCode}\n\nUse this 6-digit OTP to ${actionText}. It expires in 5 minutes.\n\nIf you did not request this code, you can safely ignore this email.`;
  const htmlBody = `
    <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; border: 1px solid #E2E6EC; border-radius: 8px; padding: 24px; color: #0F172A;">
      <div style="font-size: 12px; font-weight: 700; color: #0F5C4E; text-transform: uppercase; letter-spacing: 0.08em;">Punjab Education Foundation (PEF)</div>
      <h2 style="margin: 8px 0 12px; font-size: 20px;">Monitoring PEF Verification Code</h2>
      <p style="font-size: 14px; color: #4E5B6B; line-height: 1.5;">Use the 6-digit OTP below to ${actionText}:</p>
      <div style="margin: 20px 0; padding: 14px 20px; background: #EAF3F1; border-radius: 6px; text-align: center; font-size: 28px; font-weight: 700; letter-spacing: 0.35em; color: #0F2C27; font-family: monospace;">${safeCode}</div>
      <p style="font-size: 12px; color: #64748B; line-height: 1.5;">This code expires in 5 minutes and can only be used once. If you did not request it, ignore this message.</p>
    </div>
  `.trim();

  if (provider === 'resend') {
    const apiKey = (process.env.RESEND_API_KEY || '').trim();
    const fromAddr = (process.env.OTP_EMAIL_FROM || '').trim() || 'Monitoring PEF <onboarding@resend.dev>';
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromAddr,
        to: [email],
        subject,
        text: textBody,
        html: htmlBody,
      }),
    });
    if (!res.ok) {
      throw new Error(`Email gateway rejected request (HTTP ${res.status}). Check RESEND_API_KEY and OTP_EMAIL_FROM.`);
    }
    return;
  }

  // Brevo API
  const apiKey = (process.env.BREVO_API_KEY || '').trim();
  const fromEmail = (process.env.OTP_EMAIL_FROM || '').trim();
  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      'api-key': apiKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      sender: { name: 'Monitoring PEF', email: fromEmail },
      to: [{ email }],
      subject,
      textContent: textBody,
      htmlContent: htmlBody,
    }),
  });
  if (!res.ok) {
    throw new Error(`Email gateway rejected request (HTTP ${res.status}). Check BREVO_API_KEY and OTP_EMAIL_FROM.`);
  }
}

async function sendPhoneOtp(
  e164Phone: string,
  code: string,
  purpose: OtpPurpose,
  provider: 'twilio_sms' | 'twilio_whatsapp'
): Promise<void> {
  const sid = (process.env.TWILIO_ACCOUNT_SID || '').trim();
  const token = (process.env.TWILIO_AUTH_TOKEN || '').trim();
  const fromRaw =
    provider === 'twilio_whatsapp'
      ? (process.env.TWILIO_WHATSAPP_FROM || '').trim()
      : (process.env.TWILIO_FROM_NUMBER || '').trim();

  const from =
    provider === 'twilio_whatsapp' && !fromRaw.startsWith('whatsapp:')
      ? `whatsapp:${fromRaw}`
      : fromRaw;
  const to = provider === 'twilio_whatsapp' ? `whatsapp:${e164Phone}` : e164Phone;

  const actionText =
    purpose === 'reset_password' ? 'password reset' : 'account confirmation';
  const body = `Monitoring PEF OTP for ${actionText}: ${code}. Expires in 5 minutes. Do not share this code.`;

  const params = new URLSearchParams();
  params.set('To', to);
  params.set('From', from);
  params.set('Body', body);

  const authHeader = Buffer.from(`${sid}:${token}`).toString('base64');
  const url = `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${authHeader}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: params.toString(),
  });
  if (!res.ok) {
    throw new Error(`SMS gateway rejected request (HTTP ${res.status}). Check Twilio credentials and sender number.`);
  }
}

// ============================================================
// Google My Maps Live Fetch & Verification Parser (SSRF-safe)
// ============================================================

const MAPS_SYNC_WINDOW_MS = 10 * 60 * 1000;
const MAX_MAPS_SYNCS_PER_IP = 12;
const MAX_KML_BYTES = 10 * 1024 * 1024; // 10 MB cap
const mapSyncHistory = new Map<string, number[]>();

function extractSafeMapId(rawInput: string): string | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;
  if (/^[A-Za-z0-9_-]{12,80}$/.test(trimmed)) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();
    const allowedHost = host === 'www.google.com' || host === 'google.com' || host === 'maps.google.com';
    if (parsed.protocol !== 'https:' || !allowedHost || !parsed.pathname.startsWith('/maps/d')) {
      return null;
    }
    const mid = parsed.searchParams.get('mid') || '';
    return /^[A-Za-z0-9_-]{12,80}$/.test(mid) ? mid : null;
  } catch {
    return null;
  }
}

function decodeXmlEntities(s: string): string {
  return (s || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();
}

function cleanMapField(v: string): string {
  const s = (v || '').trim();
  if (!s || s === '-' || s === '#REF!' || s === '#N/A') return '';
  return s;
}

function normalizeTitleCaseDistrict(raw: string): string {
  const lower = (raw || '').trim().toLowerCase().replace(/\s+/g, ' ');
  if (!lower) return 'Rahim Yar Khan';
  if (lower === 'rahim yar khan') return 'Rahim Yar Khan';
  return lower.replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function normalizeMapTehsil(raw: string): string {
  const t = (raw || '').trim().toLowerCase().replace(/\s+/g, '');
  if (t.includes('khanpur')) return 'Khanpur';
  if (t.includes('liaqatpur') || t.includes('liaquatpur')) return 'Liaqatpur';
  if (t.includes('sadiqabad')) return 'Sadiqabad';
  if (t.includes('rahimyarkhan')) return 'Rahim Yar Khan';
  return cleanMapField(raw) || 'Rahim Yar Khan';
}

function normalizeMapCategory(dir: string): 'FAS' | 'EVS' | 'NSP' | 'PSRap' {
  const d = (dir || '').toUpperCase();
  if (d.includes('FAS')) return 'FAS';
  if (d.includes('EVS')) return 'EVS';
  if (d.includes('NSP')) return 'NSP';
  return 'PSRap';
}

function inferSchoolLevel(name: string): 'Primary' | 'Middle' | 'High' | 'Higher Secondary' {
  const n = (name || '').toLowerCase();
  if (n.includes('higher secondary') || n.includes('h/s') || n.includes('college')) return 'Higher Secondary';
  if (n.includes('secondary') || n.includes('high')) return 'High';
  if (n.includes('middle') || n.includes('elementary')) return 'Middle';
  return 'Primary';
}

function inferSchoolGender(name: string): 'Boys' | 'Girls' | 'Co-Education' {
  const n = (name || '').toLowerCase();
  if (n.includes('girls') || n.includes('female')) return 'Girls';
  if (n.includes('boys') || n.includes('male')) return 'Boys';
  return 'Co-Education';
}

function parseKmlSchools(xml: string) {
  const docNameMatch = xml.match(/<Document>[\s\S]*?<name>([\s\S]*?)<\/name>/);
  const sourceName = cleanMapField(decodeXmlEntities(docNameMatch?.[1] || '')) || 'Google My Maps';

  const placemarks = [...xml.matchAll(/<Placemark>([\s\S]*?)<\/Placemark>/g)].map((m) => m[1]);
  const seenCodes = new Set<string>();
  const schools: {
    code: string;
    name: string;
    category: 'FAS' | 'EVS' | 'NSP' | 'PSRap';
    phase: string;
    district: string;
    tehsil: string;
    level: 'Primary' | 'Middle' | 'High' | 'Higher Secondary';
    genderType: 'Boys' | 'Girls' | 'Co-Education';
    address: string;
    unionCouncil: string;
    ownerName: string;
    phone: string;
    altPhone: string;
    cnic: string;
    teamLead: string;
    statusRaw: string;
    isActive: boolean;
    latitude: number | null;
    longitude: number | null;
    extraNotes: string;
  }[] = [];

  for (const pm of placemarks) {
    const name = cleanMapField(decodeXmlEntities((pm.match(/<name>([\s\S]*?)<\/name>/) || [])[1] || ''));
    const coordsRaw = ((pm.match(/<coordinates>([\s\S]*?)<\/coordinates>/) || [])[1] || '').trim();
    const [lngCoord, latCoord] = coordsRaw.split(',').map((s) => Number(s.trim()));
    const data: Record<string, string> = {};
    for (const dm of pm.matchAll(/<Data name="([^"]+)">\s*<value>([\s\S]*?)<\/value>\s*<\/Data>/g)) {
      data[dm[1]] = cleanMapField(decodeXmlEntities(dm[2]));
    }
    const code = data['School Code'] || '';
    if (!code || !name || seenCodes.has(code)) continue;
    seenCodes.add(code);

    const dir = data['Directorate'] || 'FAS';
    const category = normalizeMapCategory(dir);
    const rawPhase = data['PHASE'] || '';
    const phase = dir.startsWith('PSRP')
      ? rawPhase
        ? `${dir.replace(/\s+/g, '-')}-${rawPhase}`
        : dir.replace(/\s+/g, '-')
      : rawPhase || 'Phase-1';
    const district = normalizeTitleCaseDistrict(data['District'] || 'Rahim Yar Khan');
    const tehsil = normalizeMapTehsil(data['Tehsil'] || '');
    const statusRaw = data['Status'] || 'Active';
    const isActive = statusRaw.toLowerCase() !== 'under cancellation';
    const latNum = Number(data['Latitude']) || latCoord;
    const lngNum = Number(data['Longitud']) || Number(data['Longitude']) || lngCoord;
    const round6 = (n: number) => (Number.isFinite(n) && n !== 0 ? Math.round(n * 1e6) / 1e6 : null);

    const extraParts: string[] = [];
    if (data['Category']) extraParts.push(data['Category']);
    if (data['Institute Name']) extraParts.push(`Inst: ${data['Institute Name']}`);
    if (data['Owner/Principal  Contact No.2']) extraParts.push(`Alt: ${data['Owner/Principal  Contact No.2']}`);
    if (!isActive) extraParts.push(`Status: ${statusRaw}`);

    schools.push({
      code,
      name,
      category,
      phase,
      district,
      tehsil,
      level: inferSchoolLevel(name),
      genderType: inferSchoolGender(name),
      address: data['Address'] || '',
      unionCouncil: data['Markaz/Area'] || '',
      ownerName: data['Owner / Licensee / Focal Person / Applicant Name'] || '',
      phone: data['Owner  Contact No.1'] || '',
      altPhone: data['Owner/Principal  Contact No.2'] || '',
      cnic: data['Licensee / Focal Person / Applicant CNIC'] || '',
      teamLead: data['Team Lead (M&E)'] || '',
      statusRaw,
      isActive,
      latitude: round6(latNum),
      longitude: round6(lngNum),
      extraNotes: extraParts.join(' | '),
    });
  }

  return { sourceName, schools };
}

// ============================================================
// Real-Time SSE Sync Hub & Server-Authoritative State Store
// ============================================================

interface RealtimeAssignmentRecord {
  id: string;
  schoolId: string;
  monitorId: string;
  monitorName: string;
  status: string;
  updatedAt: string;
  [key: string]: unknown;
}

interface RealtimeVisitRecord {
  id: string;
  schoolId: string;
  visitDate: string;
  [key: string]: unknown;
}

interface RealtimeIndicatorPatch {
  schoolId: string;
  indicators: unknown[];
  updatedAt: string;
}

interface RealtimeStoreState {
  version: number;
  updatedAt: string;
  assignments: Record<string, RealtimeAssignmentRecord>;
  deletedAssignmentIds: string[];
  visits: Record<string, RealtimeVisitRecord>;
  schoolIndicators: Record<string, RealtimeIndicatorPatch>;
}

const REALTIME_DATA_DIR = path.resolve(__dirname, 'data');
const REALTIME_STORE_FILE = path.join(REALTIME_DATA_DIR, 'realtime-store.json');
const MAX_DELETED_TOMBSTONES = 500;
const MAX_VISITS_STORED = 1000;
const MAX_NOTE_LENGTH = 1000;

function loadRealtimeStore(): RealtimeStoreState {
  const empty: RealtimeStoreState = {
    version: 1,
    updatedAt: new Date().toISOString(),
    assignments: {},
    deletedAssignmentIds: [],
    visits: {},
    schoolIndicators: {},
  };
  try {
    if (!fs.existsSync(REALTIME_STORE_FILE)) return empty;
    const raw = fs.readFileSync(REALTIME_STORE_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<RealtimeStoreState>;
    return {
      version: typeof parsed.version === 'number' ? parsed.version : 1,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : empty.updatedAt,
      assignments:
        parsed.assignments && typeof parsed.assignments === 'object' ? parsed.assignments : {},
      deletedAssignmentIds: Array.isArray(parsed.deletedAssignmentIds)
        ? parsed.deletedAssignmentIds.slice(-MAX_DELETED_TOMBSTONES)
        : [],
      visits: parsed.visits && typeof parsed.visits === 'object' ? parsed.visits : {},
      schoolIndicators:
        parsed.schoolIndicators && typeof parsed.schoolIndicators === 'object'
          ? parsed.schoolIndicators
          : {},
    };
  } catch {
    return empty;
  }
}

const realtimeStore: RealtimeStoreState = loadRealtimeStore();
let realtimePersistTimer: ReturnType<typeof setTimeout> | null = null;

function flushRealtimeStoreNow(): void {
  try {
    if (!fs.existsSync(REALTIME_DATA_DIR)) {
      fs.mkdirSync(REALTIME_DATA_DIR, { recursive: true });
    }
    const tmpFile = `${REALTIME_STORE_FILE}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(realtimeStore), 'utf8');
    fs.renameSync(tmpFile, REALTIME_STORE_FILE);
  } catch {
    // Gracefully keep in-memory state if disk write is unavailable
  }
}

function scheduleRealtimePersist(): void {
  if (realtimePersistTimer) return;
  realtimePersistTimer = setTimeout(() => {
    realtimePersistTimer = null;
    flushRealtimeStoreNow();
  }, 200);
}

const sseClients = new Set<Response>();

function writeSseEvent(res: Response, eventName: string, payload: unknown): boolean {
  try {
    res.write(`event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`);
    return true;
  } catch {
    return false;
  }
}

function broadcastRealtime(eventName: string, payload: unknown): void {
  for (const client of Array.from(sseClients)) {
    const ok = writeSseEvent(client, eventName, payload);
    if (!ok) {
      sseClients.delete(client);
    }
  }
}

function getRealtimeSnapshot() {
  return {
    version: realtimeStore.version,
    updatedAt: realtimeStore.updatedAt,
    assignments: Object.values(realtimeStore.assignments),
    deletedAssignmentIds: realtimeStore.deletedAssignmentIds,
    visits: Object.values(realtimeStore.visits),
    schoolIndicators: Object.values(realtimeStore.schoolIndicators),
  };
}

function isValidAssignmentRecord(obj: unknown): obj is RealtimeAssignmentRecord {
  if (!obj || typeof obj !== 'object') return false;
  const r = obj as Record<string, unknown>;
  return (
    typeof r.id === 'string' &&
    r.id.trim().length > 0 &&
    r.id.length <= 120 &&
    typeof r.schoolId === 'string' &&
    r.schoolId.trim().length > 0
  );
}

function sanitizeShortText(raw: unknown, maxLen = MAX_NOTE_LENGTH): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().slice(0, maxLen);
}

setInterval(() => {
  for (const client of Array.from(sseClients)) {
    try {
      client.write(`: heartbeat ${Date.now()}\n\n`);
    } catch {
      sseClients.delete(client);
    }
  }
}, 25 * 1000).unref();

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Larger JSON cap only for real-time sync payloads
  app.use('/api/realtime', express.json({ limit: '1mb' }));
  app.use(express.json({ limit: '16kb' }));

  // --- Real-Time SSE Stream ---
  app.get('/api/realtime/stream', (req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    if (typeof res.flushHeaders === 'function') res.flushHeaders();

    sseClients.add(res);
    writeSseEvent(res, 'sync:snapshot', getRealtimeSnapshot());

    req.on('close', () => {
      sseClients.delete(res);
    });
  });

  app.get('/api/realtime/state', (_req: Request, res: Response) => {
    res.json({ ok: true, ...getRealtimeSnapshot() });
  });

  app.post('/api/realtime/assignments/upsert', (req: Request, res: Response) => {
    const clientId = sanitizeShortText(req.body?.clientId, 80);
    const listInput: unknown[] = Array.isArray(req.body?.assignments)
      ? req.body.assignments
      : req.body?.assignment
      ? [req.body.assignment]
      : [];

    if (listInput.length === 0 || listInput.length > 500) {
      res.status(400).json({ ok: false, error: 'Provide 1 to 500 valid assignment records.' });
      return;
    }

    const accepted: RealtimeAssignmentRecord[] = [];
    const nowIso = new Date().toISOString();

    for (const rawItem of listInput) {
      if (!isValidAssignmentRecord(rawItem)) continue;
      const incoming: RealtimeAssignmentRecord = {
        ...rawItem,
        updatedAt:
          typeof rawItem.updatedAt === 'string' && rawItem.updatedAt.trim()
            ? rawItem.updatedAt
            : nowIso,
      };
      const existing = realtimeStore.assignments[incoming.id];
      // Last-write-wins using updatedAt timestamp
      if (!existing || incoming.updatedAt >= (existing.updatedAt || '')) {
        realtimeStore.assignments[incoming.id] = incoming;
        realtimeStore.deletedAssignmentIds = realtimeStore.deletedAssignmentIds.filter(
          (id) => id !== incoming.id
        );
        accepted.push(incoming);
      }
    }

    if (accepted.length > 0) {
      realtimeStore.version += 1;
      realtimeStore.updatedAt = nowIso;
      scheduleRealtimePersist();
      broadcastRealtime('assignment:upsert', {
        version: realtimeStore.version,
        clientId,
        assignments: accepted,
        eventType:
          accepted.length === 1 &&
          accepted[0].correctionRequested === true &&
          accepted[0].correctionStatus === 'Pending'
            ? 'correction:requested'
            : 'assignment:upsert',
      });
    }

    res.json({
      ok: true,
      version: realtimeStore.version,
      acceptedCount: accepted.length,
    });
  });

  app.post('/api/realtime/assignments/delete', (req: Request, res: Response) => {
    const clientId = sanitizeShortText(req.body?.clientId, 80);
    const id = sanitizeShortText(req.body?.id, 120);
    if (!id) {
      res.status(400).json({ ok: false, error: 'Missing assignment id.' });
      return;
    }
    delete realtimeStore.assignments[id];
    if (!realtimeStore.deletedAssignmentIds.includes(id)) {
      realtimeStore.deletedAssignmentIds.push(id);
      if (realtimeStore.deletedAssignmentIds.length > MAX_DELETED_TOMBSTONES) {
        realtimeStore.deletedAssignmentIds = realtimeStore.deletedAssignmentIds.slice(
          -MAX_DELETED_TOMBSTONES
        );
      }
    }
    realtimeStore.version += 1;
    realtimeStore.updatedAt = new Date().toISOString();
    scheduleRealtimePersist();
    broadcastRealtime('assignment:delete', {
      version: realtimeStore.version,
      clientId,
      id,
    });
    res.json({ ok: true, version: realtimeStore.version });
  });

  app.post('/api/realtime/correction/decide', (req: Request, res: Response) => {
    const clientId = sanitizeShortText(req.body?.clientId, 80);
    const assignmentId = sanitizeShortText(req.body?.assignmentId, 120);
    const decision = req.body?.decision;
    const note = sanitizeShortText(req.body?.note, 800);
    const decidedBy = sanitizeShortText(req.body?.decidedBy, 120) || 'Administrator';
    const fallbackAssignment = req.body?.fallbackAssignment;

    if (!assignmentId || (decision !== 'Accepted' && decision !== 'Rejected')) {
      res.status(400).json({
        ok: false,
        error: 'assignmentId and decision ("Accepted" or "Rejected") are required.',
      });
      return;
    }

    const base =
      realtimeStore.assignments[assignmentId] ||
      (isValidAssignmentRecord(fallbackAssignment) ? fallbackAssignment : null);
    if (!base) {
      res.status(404).json({ ok: false, error: 'Assignment record not found.' });
      return;
    }

    const nowIso = new Date().toISOString();
    const updated: RealtimeAssignmentRecord = {
      ...base,
      correctionRequested: false,
      correctionStatus: decision,
      correctionDecidedAt: nowIso,
      correctionDecidedBy: decidedBy,
      correctionDecisionNote: note,
      // Accept reopens the inspection as Draft so the Monitor can immediately edit & resubmit
      status: decision === 'Accepted' ? 'Draft' : base.status === 'Submitted' ? 'Submitted' : base.status,
      updatedAt: nowIso,
    };

    realtimeStore.assignments[assignmentId] = updated;
    realtimeStore.version += 1;
    realtimeStore.updatedAt = nowIso;
    flushRealtimeStoreNow();

    broadcastRealtime('correction:decided', {
      version: realtimeStore.version,
      clientId,
      assignment: updated,
      decision,
      decidedBy,
      note,
    });

    res.json({ ok: true, version: realtimeStore.version, assignment: updated });
  });

  app.post('/api/realtime/visits/create', (req: Request, res: Response) => {
    const clientId = sanitizeShortText(req.body?.clientId, 80);
    const visit = req.body?.visit;
    if (!visit || typeof visit !== 'object' || typeof visit.id !== 'string' || typeof visit.schoolId !== 'string') {
      res.status(400).json({ ok: false, error: 'Invalid visit payload.' });
      return;
    }
    const record = visit as RealtimeVisitRecord;
    realtimeStore.visits[record.id] = record;
    const keys = Object.keys(realtimeStore.visits);
    if (keys.length > MAX_VISITS_STORED) {
      for (const oldKey of keys.slice(0, keys.length - MAX_VISITS_STORED)) {
        delete realtimeStore.visits[oldKey];
      }
    }
    realtimeStore.version += 1;
    realtimeStore.updatedAt = new Date().toISOString();
    scheduleRealtimePersist();
    broadcastRealtime('visit:created', {
      version: realtimeStore.version,
      clientId,
      visit: record,
    });
    res.json({ ok: true, version: realtimeStore.version });
  });

  app.post('/api/realtime/school/indicators', (req: Request, res: Response) => {
    const clientId = sanitizeShortText(req.body?.clientId, 80);
    const schoolId = sanitizeShortText(req.body?.schoolId, 120);
    const indicators = req.body?.indicators;
    const updatedAt = sanitizeShortText(req.body?.updatedAt, 60) || new Date().toISOString();
    if (!schoolId || !Array.isArray(indicators)) {
      res.status(400).json({ ok: false, error: 'schoolId and indicators array required.' });
      return;
    }
    const patch: RealtimeIndicatorPatch = { schoolId, indicators, updatedAt };
    realtimeStore.schoolIndicators[schoolId] = patch;
    realtimeStore.version += 1;
    realtimeStore.updatedAt = updatedAt;
    scheduleRealtimePersist();
    broadcastRealtime('school:indicators', {
      version: realtimeStore.version,
      clientId,
      patch,
    });
    res.json({ ok: true, version: realtimeStore.version });
  });

  app.get('/api/otp/status', (_req: Request, res: Response) => {
    res.json(getGatewayStatus());
  });

  app.post('/api/otp/send', async (req: Request, res: Response) => {
    const channel = req.body?.channel;
    const rawDest = typeof req.body?.destination === 'string' ? req.body.destination : '';
    const purpose: OtpPurpose =
      req.body?.purpose === 'reset_password' ? 'reset_password' : 'verify_account';

    if (channel !== 'email' && channel !== 'phone') {
      res.status(400).json({ ok: false, error: 'Channel must be "email" or "phone".' });
      return;
    }

    let normalizedDest = '';
    let maskedDestination = '';
    if (channel === 'email') {
      normalizedDest = normalizeEmail(rawDest);
      if (!isValidEmail(normalizedDest)) {
        res.status(400).json({ ok: false, error: 'Enter a valid email address.' });
        return;
      }
      maskedDestination = maskEmail(normalizedDest);
    } else {
      const e164 = normalizePhoneE164(rawDest);
      if (!e164) {
        res.status(400).json({ ok: false, error: 'Enter a valid mobile number (10–13 digits).' });
        return;
      }
      normalizedDest = e164;
      maskedDestination = maskPhone(e164);
    }

    const now = Date.now();
    const ip = getClientIp(req);
    const destKey = `${channel}:${normalizedDest}`;

    const recentIp = (ipSendHistory.get(ip) || []).filter((ts) => now - ts < RATE_WINDOW_MS);
    if (recentIp.length >= MAX_SENDS_PER_IP) {
      res.status(429).json({
        ok: false,
        error: 'Too many OTP requests from this network. Please wait a few minutes.',
      });
      return;
    }

    const recentDest = (destSendHistory.get(destKey) || []).filter((ts) => now - ts < RATE_WINDOW_MS);
    const lastSent = recentDest[recentDest.length - 1] || 0;
    if (lastSent && now - lastSent < OTP_RESEND_COOLDOWN_MS) {
      const waitSec = Math.ceil((OTP_RESEND_COOLDOWN_MS - (now - lastSent)) / 1000);
      res.status(429).json({
        ok: false,
        error: `Please wait ${waitSec}s before requesting another OTP.`,
        retryAfterSec: waitSec,
      });
      return;
    }
    if (recentDest.length >= MAX_SENDS_PER_DEST) {
      res.status(429).json({
        ok: false,
        error: 'OTP send limit reached for this contact. Please try again in 15 minutes.',
      });
      return;
    }

    const otpCode = String(crypto.randomInt(100000, 1000000));
    const salt = crypto.randomBytes(16).toString('hex');
    const codeHash = hashOtp(otpCode, salt);
    const challengeId = crypto.randomUUID();
    const gateway = getGatewayStatus();

    let delivered = false;
    let mode: 'live' | 'preview' = 'preview';
    let provider = 'preview';

    try {
      if (channel === 'email' && gateway.emailProvider !== 'none') {
        await sendEmailOtp(normalizedDest, otpCode, purpose, gateway.emailProvider);
        delivered = true;
        mode = 'live';
        provider = gateway.emailProvider;
      } else if (channel === 'phone' && gateway.smsProvider !== 'none') {
        await sendPhoneOtp(normalizedDest, otpCode, purpose, gateway.smsProvider);
        delivered = true;
        mode = 'live';
        provider = gateway.smsProvider;
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to send OTP via gateway.';
      res.status(502).json({ ok: false, error: msg });
      return;
    }

    // Record rate limits and store single-use hashed challenge
    destSendHistory.set(destKey, [...recentDest, now]);
    ipSendHistory.set(ip, [...recentIp, now]);
    challenges.set(challengeId, {
      id: challengeId,
      channel,
      destinationKey: destKey,
      maskedDestination,
      salt,
      codeHash,
      createdAt: now,
      expiresAt: now + OTP_TTL_MS,
      attemptsLeft: OTP_MAX_VERIFY_ATTEMPTS,
    });

    res.json({
      ok: true,
      challengeId,
      channel,
      maskedDestination,
      delivered,
      mode,
      provider,
      expiresInSec: Math.round(OTP_TTL_MS / 1000),
      resendAfterSec: Math.round(OTP_RESEND_COOLDOWN_MS / 1000),
      // Only return previewCode when NO live gateway is configured for this channel
      ...(mode === 'preview' ? { previewCode: otpCode } : {}),
    });
  });

  app.post('/api/otp/verify', (req: Request, res: Response) => {
    const challengeId = typeof req.body?.challengeId === 'string' ? req.body.challengeId.trim() : '';
    const rawCode = typeof req.body?.code === 'string' ? req.body.code : '';
    const cleanCode = rawCode.replace(/\D/g, '');

    if (!challengeId) {
      res.status(400).json({ ok: false, error: 'Missing verification session. Request a new OTP.' });
      return;
    }
    if (cleanCode.length !== 6) {
      res.status(400).json({ ok: false, error: 'Enter the 6-digit OTP verification code.' });
      return;
    }

    const challenge = challenges.get(challengeId);
    if (!challenge) {
      res.status(400).json({ ok: false, error: 'OTP session not found or already used. Request a new code.' });
      return;
    }
    if (Date.now() > challenge.expiresAt) {
      challenges.delete(challengeId);
      res.status(400).json({ ok: false, error: 'OTP code has expired. Request a new code.' });
      return;
    }
    if (challenge.attemptsLeft <= 0) {
      challenges.delete(challengeId);
      res.status(400).json({ ok: false, error: 'Too many invalid attempts. Request a new code.' });
      return;
    }

    const computed = hashOtp(cleanCode, challenge.salt);
    if (!safeHexEqual(computed, challenge.codeHash)) {
      challenge.attemptsLeft -= 1;
      if (challenge.attemptsLeft <= 0) {
        challenges.delete(challengeId);
        res.status(400).json({
          ok: false,
          error: 'Too many invalid attempts. Please request a new OTP code.',
          attemptsLeft: 0,
        });
        return;
      }
      res.status(400).json({
        ok: false,
        error: `Incorrect OTP code. (${challenge.attemptsLeft} attempts left)`,
        attemptsLeft: challenge.attemptsLeft,
      });
      return;
    }

    // Consume challenge so it cannot be replayed
    challenges.delete(challengeId);
    res.json({
      ok: true,
      verified: true,
      channel: challenge.channel,
      maskedDestination: challenge.maskedDestination,
    });
  });

  app.post('/api/maps/sync', async (req: Request, res: Response) => {
    const rawUrl = typeof req.body?.mapUrl === 'string' ? req.body.mapUrl : '';
    const mapId = extractSafeMapId(rawUrl);
    if (!mapId) {
      res.status(400).json({
        ok: false,
        error: 'Please enter a valid Google My Maps link (https://www.google.com/maps/d/...).',
      });
      return;
    }

    const now = Date.now();
    const ip = getClientIp(req);
    const recent = (mapSyncHistory.get(ip) || []).filter((ts) => now - ts < MAPS_SYNC_WINDOW_MS);
    if (recent.length >= MAX_MAPS_SYNCS_PER_IP) {
      res.status(429).json({
        ok: false,
        error: 'Sync limit reached temporarily. Please wait a few minutes and try again.',
      });
      return;
    }
    mapSyncHistory.set(ip, [...recent, now]);

    const kmlUrl = `https://www.google.com/maps/d/kml?mid=${encodeURIComponent(mapId)}&forcekml=1`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20000);
    try {
      const upstream = await fetch(kmlUrl, {
        method: 'GET',
        signal: controller.signal,
        headers: {
          Accept: 'application/vnd.google-earth.kml+xml, application/xml, text/xml',
          'User-Agent': 'PEF-Monitor-Pro/1.0',
        },
      });
      if (!upstream.ok) {
        res.status(502).json({
          ok: false,
          error: `Google My Maps returned HTTP ${upstream.status}. Ensure the map is shared with "Anyone with the link can view".`,
        });
        return;
      }
      const text = await upstream.text();
      if (text.length > MAX_KML_BYTES) {
        res.status(413).json({ ok: false, error: 'Map file exceeds 10 MB limit.' });
        return;
      }
      if (!text.includes('<kml') || !text.includes('<Placemark>')) {
        res.status(422).json({
          ok: false,
          error: 'Could not read school placemarks from that link. Confirm the Google My Maps sharing setting is public.',
        });
        return;
      }

      const parsed = parseKmlSchools(text);
      res.json({
        ok: true,
        mapId,
        sourceName: parsed.sourceName,
        total: parsed.schools.length,
        fetchedAt: new Date().toISOString(),
        schools: parsed.schools,
      });
    } catch (err) {
      const aborted = err instanceof Error && err.name === 'AbortError';
      res.status(504).json({
        ok: false,
        error: aborted
          ? 'Timed out connecting to Google My Maps. Please check your internet connection and retry.'
          : 'Unable to fetch data from Google My Maps right now.',
      });
    } finally {
      clearTimeout(timeout);
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(__dirname, 'dist');

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (req: Request, res: Response) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ ok: false, error: 'Not found' });
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    const gw = getGatewayStatus();
    console.log(
      `Monitoring PEF server running on http://0.0.0.0:${port} (Email OTP: ${gw.emailProvider}, SMS OTP: ${gw.smsProvider})`
    );
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
