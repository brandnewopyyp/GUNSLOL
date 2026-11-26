import express, { Request, Response, NextFunction } from 'express';
import { createServer as createViteServer } from 'vite';
import multer from 'multer';
import crypto from 'crypto';
import dns from 'node:dns/promises';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import QRCode from 'qrcode';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getAuth, DecodedIdToken } from 'firebase-admin/auth';
import firebaseConfig from './firebase-applet-config.json' with { type: 'json' };
import { detectMediaByMagicBytes } from './src/lib/mediaSignatures.ts';

dotenv.config();

const PORT = Number(process.env.PORT || 3000);
const BOOTSTRAP_OWNER_EMAIL = 'temuujintemuujin2101@gmail.com';
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}
const OWNERSHIP_FILE = path.join(UPLOADS_DIR, '.ownership.json');
const DOMAINS_FILE = path.join(UPLOADS_DIR, '.domains.json');
const SECURITY_FILE = path.join(UPLOADS_DIR, '.security.json');

if (!getApps().length) {
  initializeApp({
    projectId: firebaseConfig.projectId,
  });
}
const adminAuth = getAuth();

interface AuthRequest extends Request {
  user?: DecodedIdToken;
}

interface VerifiedDomainEntry {
  domain: string;
  username: string;
  ownerUid: string;
  txtToken: string;
  verifiedAt: number;
}

interface UserSecurityState {
  twoFactorEnabled: boolean;
  revokedBeforeMs: number;
  sessionVersion: number;
}

async function readJsonFile<T>(filePath: string, fallback: T): Promise<T> {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    const raw = await fs.promises.readFile(filePath, 'utf8');
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

async function writeJsonFile(filePath: string, data: unknown): Promise<void> {
  await fs.promises.writeFile(filePath, JSON.stringify(data, null, 2), 'utf8');
}

function signPayload(payloadB64: string): string {
  return crypto.createHmac('sha256', SESSION_SECRET).update(payloadB64).digest('base64url');
}

function verifySignedPayload(payloadB64: string, signature: string): boolean {
  const expected = signPayload(payloadB64);
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(signature, 'utf8');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

async function getUserSecurityState(uid: string): Promise<UserSecurityState> {
  const all = await readJsonFile<Record<string, UserSecurityState>>(SECURITY_FILE, {});
  return (
    all[uid] || {
      twoFactorEnabled: false,
      revokedBeforeMs: 0,
      sessionVersion: 1,
    }
  );
}

async function updateUserSecurityState(
  uid: string,
  updater: (prev: UserSecurityState) => UserSecurityState
): Promise<UserSecurityState> {
  const all = await readJsonFile<Record<string, UserSecurityState>>(SECURITY_FILE, {});
  const prev = all[uid] || {
    twoFactorEnabled: false,
    revokedBeforeMs: 0,
    sessionVersion: 1,
  };
  const next = updater(prev);
  all[uid] = next;
  await writeJsonFile(SECURITY_FILE, all);
  return next;
}

function createSignedProof(kind: '2fa' | 'session', uid: string, sessionVersion: number, ttlMs: number): string {
  const payloadB64 = Buffer.from(
    JSON.stringify({ kind, uid, sessionVersion, exp: Date.now() + ttlMs }),
    'utf8'
  ).toString('base64url');
  return `${payloadB64}.${signPayload(payloadB64)}`;
}

function verifySignedProof(
  token: string | undefined,
  expectedKind: '2fa' | 'session',
  expectedUid: string,
  minSessionVersion: number
): boolean {
  if (!token || typeof token !== 'string') return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payloadB64, sig] = parts;
  if (!payloadB64 || !sig || !verifySignedPayload(payloadB64, sig)) return false;
  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
      kind?: string;
      uid?: string;
      sessionVersion?: number;
      exp?: number;
    };
    if (parsed.kind !== expectedKind) return false;
    if (parsed.uid !== expectedUid) return false;
    if (!parsed.exp || parsed.exp < Date.now()) return false;
    if ((parsed.sessionVersion || 0) < minSessionVersion) return false;
    return true;
  } catch {
    return false;
  }
}

// Base32 + RFC 6238 TOTP helpers
const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

function encodeBase32(buf: Buffer): string {
  let bits = 0;
  let value = 0;
  let output = '';
  for (const byte of buf) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
}

function decodeBase32(input: string): Buffer | null {
  const clean = input.toUpperCase().replace(/=+$/, '').replace(/\s+/g, '');
  if (!clean || !/^[A-Z2-7]+$/.test(clean)) return null;
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];
  for (const ch of clean) {
    const idx = BASE32_ALPHABET.indexOf(ch);
    if (idx === -1) return null;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

function generateTotpAtCounter(secretBytes: Buffer, counter: number): string {
  const counterBuf = Buffer.alloc(8);
  counterBuf.writeBigUInt64BE(BigInt(counter), 0);
  const hmac = crypto.createHmac('sha1', secretBytes).update(counterBuf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const code =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);
  return String(code % 1_000_000).padStart(6, '0');
}

function verifyTotpCode(secretBase32: string, code: string, windowSteps = 1): boolean {
  const cleanCode = code.trim();
  if (!/^\d{6}$/.test(cleanCode)) return false;
  const secretBytes = decodeBase32(secretBase32);
  if (!secretBytes || secretBytes.length < 10) return false;
  const currentCounter = Math.floor(Date.now() / 1000 / 30);
  for (let delta = -windowSteps; delta <= windowSteps; delta += 1) {
    const candidate = generateTotpAtCounter(secretBytes, currentCounter + delta);
    const a = Buffer.from(candidate, 'utf8');
    const b = Buffer.from(cleanCode, 'utf8');
    if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
      return true;
    }
  }
  return false;
}

function validateCustomDomainHostname(raw: string): { valid: boolean; domain: string; reason?: string } {
  const domain = raw.trim().toLowerCase().replace(/\.$/, '');
  if (!domain || domain.length < 4 || domain.length > 128) {
    return { valid: false, domain, reason: 'Domain must be between 4 and 128 characters.' };
  }
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(domain) || domain.includes(':')) {
    return { valid: false, domain, reason: 'IP addresses and ports are not allowed.' };
  }
  if (
    domain === 'localhost' ||
    domain.endsWith('.localhost') ||
    domain.endsWith('.local') ||
    domain.endsWith('.internal') ||
    domain === 'void.lol' ||
    domain.endsWith('.void.lol')
  ) {
    return { valid: false, domain, reason: 'Reserved or local hostnames cannot be bound.' };
  }
  const fqdnRegex = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/;
  if (!fqdnRegex.test(domain)) {
    return { valid: false, domain, reason: 'Enter a valid domain name (e.g. links.yourdomain.com).' };
  }
  return { valid: true, domain };
}

// Simple sliding-window rate limiter per IP
const rateMap = new Map<string, { count: number; resetAt: number }>();
function rateLimit(maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const key = `${req.ip || 'unknown'}:${req.path}`;
    const now = Date.now();
    const entry = rateMap.get(key);
    if (!entry || now > entry.resetAt) {
      rateMap.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }
    if (entry.count >= maxRequests) {
      return res.status(429).json({ error: 'Too many requests. Please slow down.' });
    }
    entry.count += 1;
    return next();
  };
}

// Verify Firebase ID token & enforce server-side session revocation watermark
async function requireAuth(req: AuthRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  const token = authHeader.slice('Bearer '.length).trim();
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    const sec = await getUserSecurityState(decoded.uid);
    if (sec.revokedBeforeMs > 0) {
      const sessionProof = typeof req.headers['x-void-session'] === 'string' ? req.headers['x-void-session'] : '';
      const validSurvivingSession = verifySignedProof(sessionProof, 'session', decoded.uid, sec.sessionVersion);
      const authTimeMs = Number(decoded.auth_time || 0) * 1000;
      if (!validSurvivingSession && authTimeMs < sec.revokedBeforeMs) {
        return res.status(401).json({
          error: 'Session has been revoked. Please sign in again.',
          code: 'SESSION_REVOKED',
        });
      }
    }
    req.user = decoded;
    return next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired authentication token' });
  }
}

// Enforce signed TOTP 2FA proof when enabled for the user account
async function requireTwoFactorIfEnabled(req: AuthRequest, res: Response, next: NextFunction) {
  if (!req.user) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  const sec = await getUserSecurityState(req.user.uid);
  if (!sec.twoFactorEnabled) {
    return next();
  }
  const twoFaProof = typeof req.headers['x-void-2fa'] === 'string' ? req.headers['x-void-2fa'] : '';
  if (!verifySignedProof(twoFaProof, '2fa', req.user.uid, sec.sessionVersion)) {
    return res.status(401).json({
      error: 'Two-factor verification required',
      code: '2FA_REQUIRED',
    });
  }
  return next();
}

function isBootstrapAdmin(user?: DecodedIdToken): boolean {
  return Boolean(user?.email_verified && user?.email?.toLowerCase() === BOOTSTRAP_OWNER_EMAIL);
}

function getAppBaseUrl(req: Request): string {
  const configured = (process.env.APP_URL || '').trim().replace(/\/$/, '');
  if (configured && /^https?:\/\//i.test(configured)) {
    return configured;
  }
  return `${req.protocol}://${req.get('host')}`;
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024 }, // 50MB max
});

// In-memory short-lived Discord OAuth CSRF state map
const discordStates = new Map<string, { uid: string; createdAt: number }>();

// Authorized Discord Bot Gateway Presence Cache (only active when DISCORD_BOT_TOKEN is configured)
interface CachedDiscordActivity {
  type: number;
  name: string;
  details?: string;
  state?: string;
  largeImageUrl?: string;
  smallImageUrl?: string;
  timestamps?: { start?: number; end?: number };
}

interface CachedDiscordPresence {
  discordId: string;
  status: 'online' | 'idle' | 'dnd' | 'offline';
  username: string;
  displayName: string;
  avatarUrl: string;
  activities: CachedDiscordActivity[];
  spotify: {
    song: string;
    artist: string;
    album?: string;
    albumArtUrl?: string;
    timestamps?: { start?: number; end?: number };
  } | null;
  updatedAt: number;
}

const discordPresenceCache = new Map<string, CachedDiscordPresence>();
const discordUserMetaCache = new Map<string, { username: string; displayName: string; avatarUrl: string }>();
let discordGatewayStarted = false;

function resolveDiscordAssetUrl(asset?: string, applicationId?: string): string | undefined {
  if (!asset) return undefined;
  if (asset.startsWith('mp:')) {
    return `https://media.discordapp.net/${asset.slice(3)}`;
  }
  if (asset.startsWith('spotify:')) {
    return `https://i.scdn.co/image/${asset.slice('spotify:'.length)}`;
  }
  if (applicationId && /^[0-9]+$/.test(asset)) {
    return `https://cdn.discordapp.com/app-assets/${applicationId}/${asset}.png`;
  }
  return undefined;
}

function buildDiscordAvatarUrl(user?: { id?: string; avatar?: string | null }): string {
  if (!user?.id) return '';
  if (user.avatar) {
    const ext = user.avatar.startsWith('a_') ? 'gif' : 'png';
    return `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.${ext}?size=128`;
  }
  return '';
}

function ingestDiscordPresencePayload(raw: Record<string, unknown>) {
  const userObj = (raw.user || {}) as {
    id?: string;
    username?: string;
    global_name?: string | null;
    avatar?: string | null;
  };
  const userId = userObj.id;
  if (!userId || !/^\d{15,22}$/.test(userId)) return;

  const existingMeta = discordUserMetaCache.get(userId);
  const username = userObj.username || existingMeta?.username || 'Discord User';
  const displayName = userObj.global_name || userObj.username || existingMeta?.displayName || username;
  const avatarUrl = buildDiscordAvatarUrl(userObj) || existingMeta?.avatarUrl || '';
  if (userObj.username || avatarUrl) {
    discordUserMetaCache.set(userId, { username, displayName, avatarUrl });
  }

  const rawStatus = String(raw.status || 'offline');
  const status: CachedDiscordPresence['status'] =
    rawStatus === 'online' || rawStatus === 'idle' || rawStatus === 'dnd' ? rawStatus : 'offline';

  const rawActivities = Array.isArray(raw.activities) ? (raw.activities as Array<Record<string, unknown>>) : [];
  let spotify: CachedDiscordPresence['spotify'] = null;
  const activities: CachedDiscordActivity[] = [];

  for (const act of rawActivities) {
    const actType = Number(act.type ?? 0);
    const name = typeof act.name === 'string' ? act.name.slice(0, 120) : '';
    const details = typeof act.details === 'string' ? act.details.slice(0, 140) : undefined;
    const state = typeof act.state === 'string' ? act.state.slice(0, 140) : undefined;
    const appId = typeof act.application_id === 'string' ? act.application_id : undefined;
    const assets = (act.assets || {}) as { large_image?: string; small_image?: string };
    const timestamps = (act.timestamps || undefined) as { start?: number; end?: number } | undefined;

    if (actType === 2 && act.id === 'spotify:1') {
      spotify = {
        song: details || name || 'Spotify Track',
        artist: (state || '').replace(/;/g, ','),
        album: typeof (act.assets as { large_text?: string } | undefined)?.large_text === 'string'
          ? (act.assets as { large_text?: string }).large_text
          : undefined,
        albumArtUrl: resolveDiscordAssetUrl(assets.large_image, appId),
        timestamps,
      };
    }

    if (actType !== 4 && name) {
      activities.push({
        type: actType,
        name,
        details,
        state,
        largeImageUrl: resolveDiscordAssetUrl(assets.large_image, appId),
        smallImageUrl: resolveDiscordAssetUrl(assets.small_image, appId),
        timestamps,
      });
    }
  }

  discordPresenceCache.set(userId, {
    discordId: userId,
    status,
    username,
    displayName,
    avatarUrl,
    activities,
    spotify,
    updatedAt: Date.now(),
  });
}

function startDiscordPresenceGateway() {
  const botToken = (process.env.DISCORD_BOT_TOKEN || '').trim();
  if (!botToken || discordGatewayStarted || typeof WebSocket === 'undefined') {
    return;
  }
  discordGatewayStarted = true;
  let seq: number | null = null;
  let heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  let reconnectDelay = 3000;

  const connect = () => {
    const ws = new WebSocket('wss://gateway.discord.gg/?v=10&encoding=json');

    ws.addEventListener('message', (event) => {
      try {
        const msg = JSON.parse(String(event.data)) as {
          op: number;
          t?: string | null;
          s?: number | null;
          d?: Record<string, unknown>;
        };
        if (typeof msg.s === 'number') seq = msg.s;

        if (msg.op === 10 && msg.d) {
          const interval = Number(msg.d.heartbeat_interval || 41250);
          if (heartbeatTimer) clearInterval(heartbeatTimer);
          heartbeatTimer = setInterval(() => {
            if (ws.readyState === WebSocket.OPEN) {
              ws.send(JSON.stringify({ op: 1, d: seq }));
            }
          }, interval);

          // Identify with GUILDS (1<<0) and GUILD_PRESENCES (1<<8)
          ws.send(
            JSON.stringify({
              op: 2,
              d: {
                token: botToken,
                intents: (1 << 0) | (1 << 8),
                properties: { os: 'linux', browser: 'void.lol', device: 'void.lol' },
              },
            })
          );
          reconnectDelay = 3000;
        } else if (msg.op === 0 && msg.d) {
          if (msg.t === 'GUILD_CREATE') {
            const members = Array.isArray(msg.d.members) ? (msg.d.members as Array<Record<string, unknown>>) : [];
            for (const m of members) {
              const u = (m.user || {}) as { id?: string; username?: string; global_name?: string | null; avatar?: string | null };
              if (u.id && u.username) {
                discordUserMetaCache.set(u.id, {
                  username: u.username,
                  displayName: u.global_name || u.username,
                  avatarUrl: buildDiscordAvatarUrl(u),
                });
              }
            }
            const presences = Array.isArray(msg.d.presences) ? (msg.d.presences as Array<Record<string, unknown>>) : [];
            for (const p of presences) {
              ingestDiscordPresencePayload(p);
            }
          } else if (msg.t === 'PRESENCE_UPDATE') {
            ingestDiscordPresencePayload(msg.d);
          }
        }
      } catch {
        // Ignore malformed gateway frames
      }
    });

    ws.addEventListener('close', () => {
      if (heartbeatTimer) {
        clearInterval(heartbeatTimer);
        heartbeatTimer = null;
      }
      setTimeout(connect, reconnectDelay);
      reconnectDelay = Math.min(60_000, reconnectDelay * 2);
    });

    ws.addEventListener('error', () => {
      try {
        ws.close();
      } catch {
        // ignore
      }
    });
  };

  connect();
}

const ALLOWED_UPLOAD_FILENAME_REGEX = /^[a-f0-9-]+\.(png|jpg|webp|gif|mp4|webm|mp3|wav|ogg|m4a|woff2|woff|ttf|otf)$/;

async function startServer() {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Baseline security headers (preserve AI Studio iframe embed compatibility)
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');

    // Enforce HTTPS redirect on non-local production traffic behind proxy
    if (process.env.NODE_ENV === 'production' && req.path !== '/api/health') {
      const proto = req.get('x-forwarded-proto') || req.protocol;
      const host = (req.get('host') || '').split(':')[0].toLowerCase();
      const isLocal = host === 'localhost' || host === '127.0.0.1' || host === '0.0.0.0';
      if (!isLocal && proto === 'http') {
        return res.redirect(301, `https://${req.get('host')}${req.originalUrl}`);
      }
    }
    next();
  });

  // Stripe webhook requires raw body for signature verification
  app.post('/api/payments/webhook', express.raw({ type: 'application/json' }), (req, res) => {
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
    if (!webhookSecret) {
      return res.status(503).json({ error: 'Stripe webhook secret is not configured' });
    }
    const sigHeader = req.headers['stripe-signature'];
    if (typeof sigHeader !== 'string') {
      return res.status(400).json({ error: 'Missing Stripe-Signature header' });
    }
    const parts = Object.fromEntries(sigHeader.split(',').map((kv) => kv.split('=')));
    const timestamp = parts['t'];
    const signature = parts['v1'];
    if (!timestamp || !signature) {
      return res.status(400).json({ error: 'Malformed Stripe-Signature header' });
    }
    const payload = Buffer.isBuffer(req.body) ? req.body.toString('utf8') : JSON.stringify(req.body);
    const expected = crypto
      .createHmac('sha256', webhookSecret)
      .update(`${timestamp}.${payload}`)
      .digest('hex');

    const sigBuf = Buffer.from(signature, 'utf8');
    const expBuf = Buffer.from(expected, 'utf8');
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return res.status(400).json({ error: 'Invalid webhook signature' });
    }

    return res.json({ received: true });
  });

  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'void.lol' });
  });

  // Integration availability check (booleans only, never secrets)
  app.get('/api/config/integrations', (_req, res) => {
    res.json({
      stripeConfigured: Boolean(process.env.STRIPE_SECRET_KEY),
      discordConfigured: Boolean(process.env.DISCORD_CLIENT_ID && process.env.DISCORD_CLIENT_SECRET),
      discordBotConfigured: Boolean((process.env.DISCORD_BOT_TOKEN || '').trim()),
    });
  });

  // Secure media & custom font upload
  app.post(
    '/api/files/upload',
    rateLimit(30, 60_000),
    requireAuth,
    requireTwoFactorIfEnabled,
    (req: AuthRequest, res: Response, next: NextFunction) => {
      upload.single('file')(req, res, (err: unknown) => {
        if (err instanceof multer.MulterError) {
          if (err.code === 'LIMIT_FILE_SIZE') {
            return res.status(413).json({ error: 'File exceeds the 50 MB upload limit.' });
          }
          return res.status(400).json({ error: err.message || 'Invalid multipart upload.' });
        }
        if (err) {
          return res.status(400).json({ error: 'Invalid upload payload.' });
        }
        return next();
      });
    },
    async (req: AuthRequest, res: Response) => {
      try {
        if (!req.file || !req.file.buffer) {
          return res.status(400).json({ error: 'No file provided' });
        }

        const detected = detectMediaByMagicBytes(req.file.buffer, {
          mimeType: req.file.mimetype,
          fileName: req.file.originalname,
        });
        if (!detected) {
          return res.status(415).json({
            error:
              'Unsupported or unsafe file signature. Allowed formats: PNG, JPG, WEBP, GIF, MP4, WEBM, MP3, WAV, OGG, M4A, WOFF2, WOFF, TTF, OTF.',
          });
        }

        const storedName = `${crypto.randomUUID()}.${detected.ext}`;
        const targetPath = path.resolve(UPLOADS_DIR, storedName);
        if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
          return res.status(400).json({ error: 'Invalid destination path' });
        }

        await fs.promises.writeFile(targetPath, req.file.buffer);

        const ownership = await readJsonFile<Record<string, string>>(OWNERSHIP_FILE, {});
        ownership[storedName] = req.user!.uid;
        await writeJsonFile(OWNERSHIP_FILE, ownership);

        return res.status(201).json({
          storedName,
          url: `/uploads/${storedName}`,
          mimeType: detected.mimeType,
          category: detected.category,
          sizeBytes: req.file.size,
        });
      } catch (err) {
        console.error('Upload error:', err);
        return res.status(500).json({ error: 'Upload failed' });
      }
    }
  );

  // Secure media deletion enforcing uploader ownership
  app.delete('/api/files/:storedName', rateLimit(40, 60_000), requireAuth, requireTwoFactorIfEnabled, async (req: AuthRequest, res: Response) => {
    const rawName = String(req.params.storedName || '');
    if (!ALLOWED_UPLOAD_FILENAME_REGEX.test(rawName)) {
      return res.status(400).json({ error: 'Invalid file identifier' });
    }
    const targetPath = path.resolve(UPLOADS_DIR, rawName);
    if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
      return res.status(400).json({ error: 'Invalid file path' });
    }

    const ownership = await readJsonFile<Record<string, string>>(OWNERSHIP_FILE, {});
    const ownerUid = ownership[rawName];
    if (!isBootstrapAdmin(req.user) && ownerUid !== req.user?.uid) {
      return res.status(403).json({ error: 'Forbidden: you do not own this hosted file' });
    }

    try {
      if (fs.existsSync(targetPath)) {
        await fs.promises.unlink(targetPath);
      }
      if (rawName in ownership) {
        delete ownership[rawName];
        await writeJsonFile(OWNERSHIP_FILE, ownership);
      }
      return res.json({ deleted: true });
    } catch {
      return res.status(500).json({ error: 'Could not remove file' });
    }
  });

  // Safe static serving for hosted media & fonts (blocks HTML/SVG/JS execution)
  app.get('/uploads/:filename', (req: Request, res: Response) => {
    const rawName = String(req.params.filename || '');
    if (!ALLOWED_UPLOAD_FILENAME_REGEX.test(rawName)) {
      return res.status(404).json({ error: 'File not found' });
    }
    const targetPath = path.resolve(UPLOADS_DIR, rawName);
    if (!targetPath.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(targetPath)) {
      return res.status(404).json({ error: 'File not found' });
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'none'; img-src 'self'; media-src 'self'; font-src 'self'");
    res.setHeader('Cache-Control', 'public, max-age=86400');
    if (rawName.endsWith('.m4a')) {
      res.type('audio/mp4');
    } else if (rawName.endsWith('.ogg')) {
      res.type('audio/ogg');
    }
    if (/\.(woff2|woff|ttf|otf)$/.test(rawName)) {
      res.setHeader('Access-Control-Allow-Origin', '*');
    }
    return res.sendFile(targetPath);
  });

  // Real TOTP 2FA QR enrollment
  app.post('/api/2fa/setup', rateLimit(15, 60_000), requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const secret = encodeBase32(crypto.randomBytes(20));
      const labelEmail = encodeURIComponent(req.user?.email || req.user?.uid || 'creator');
      const otpauthUrl = `otpauth://totp/VOID.LOL:${labelEmail}?secret=${secret}&issuer=VOID.LOL&algorithm=SHA1&digits=6&period=30`;
      const qrDataUrl = await QRCode.toDataURL(otpauthUrl, {
        width: 220,
        margin: 1,
        color: { dark: '#08080B', light: '#FFFFFF' },
      });
      return res.json({ secret, otpauthUrl, qrDataUrl });
    } catch {
      return res.status(500).json({ error: 'Unable to initialize authenticator setup' });
    }
  });

  // Real TOTP 2FA & single-use recovery code verification (issues signed 2FA proof)
  app.post('/api/2fa/verify', rateLimit(12, 60_000), requireAuth, async (req: AuthRequest, res: Response) => {
    const { secret, code, recoveryCodeHashes } = req.body as {
      secret?: string;
      code?: string;
      recoveryCodeHashes?: string[];
    };

    if (typeof code !== 'string' || !code.trim()) {
      return res.status(400).json({ valid: false, error: 'Verification code is required' });
    }

    const sec = await getUserSecurityState(req.user!.uid);
    const cleaned = code.trim().toUpperCase();
    if (/^\d{6}$/.test(cleaned) && typeof secret === 'string' && secret.trim()) {
      const valid = verifyTotpCode(secret, cleaned, 1);
      if (!valid) {
        return res.status(400).json({ valid: false, error: 'Invalid or expired 6-digit authenticator code' });
      }
      const twoFactorProof = createSignedProof('2fa', req.user!.uid, sec.sessionVersion, 12 * 60 * 60_000);
      return res.json({ valid: true, method: 'totp', twoFactorProof });
    }

    if (Array.isArray(recoveryCodeHashes) && recoveryCodeHashes.length > 0) {
      const candidateHash = crypto.createHash('sha256').update(cleaned).digest('hex');
      const matched = recoveryCodeHashes.find((h) => {
        if (typeof h !== 'string' || h.length !== candidateHash.length) return false;
        return crypto.timingSafeEqual(Buffer.from(h, 'utf8'), Buffer.from(candidateHash, 'utf8'));
      });
      if (matched) {
        const twoFactorProof = createSignedProof('2fa', req.user!.uid, sec.sessionVersion, 12 * 60 * 60_000);
        return res.json({ valid: true, method: 'recovery', usedRecoveryHash: matched, twoFactorProof });
      }
    }

    return res.status(400).json({ valid: false, error: 'Invalid verification code' });
  });

  // Persist server-side 2FA enforcement lock after valid TOTP/recovery proof
  app.post('/api/2fa/state', rateLimit(12, 60_000), requireAuth, async (req: AuthRequest, res: Response) => {
    const { enabled } = req.body as { enabled?: boolean };
    if (typeof enabled !== 'boolean') {
      return res.status(400).json({ error: 'enabled boolean is required' });
    }
    const sec = await getUserSecurityState(req.user!.uid);
    const twoFaProof = typeof req.headers['x-void-2fa'] === 'string' ? req.headers['x-void-2fa'] : '';
    if (!verifySignedProof(twoFaProof, '2fa', req.user!.uid, sec.sessionVersion)) {
      return res.status(401).json({ error: 'Valid TOTP verification proof required', code: '2FA_REQUIRED' });
    }
    const next = await updateUserSecurityState(req.user!.uid, (prev) => ({
      ...prev,
      twoFactorEnabled: enabled,
    }));
    return res.json({ twoFactorEnabled: next.twoFactorEnabled });
  });

  // Generate 8 single-use recovery codes + SHA-256 hashes
  app.post('/api/2fa/recovery-codes', rateLimit(10, 60_000), requireAuth, requireTwoFactorIfEnabled, (_req: AuthRequest, res: Response) => {
    const codes: string[] = [];
    const hashes: string[] = [];
    for (let i = 0; i < 8; i += 1) {
      const partA = crypto.randomBytes(2).toString('hex').toUpperCase();
      const partB = crypto.randomBytes(2).toString('hex').toUpperCase();
      const plain = `${partA}-${partB}`;
      codes.push(plain);
      hashes.push(crypto.createHash('sha256').update(plain).digest('hex'));
    }
    return res.json({ codes, hashes });
  });

  // Revoke all other sessions server-side and return fresh proofs for the surviving session
  app.post('/api/sessions/revoke-all', rateLimit(10, 60_000), requireAuth, requireTwoFactorIfEnabled, async (req: AuthRequest, res: Response) => {
    const now = Date.now();
    const next = await updateUserSecurityState(req.user!.uid, (prev) => ({
      ...prev,
      revokedBeforeMs: now,
      sessionVersion: (prev.sessionVersion || 1) + 1,
    }));
    const sessionProof = createSignedProof('session', req.user!.uid, next.sessionVersion, 7 * 24 * 60 * 60_000);
    const twoFactorProof = next.twoFactorEnabled
      ? createSignedProof('2fa', req.user!.uid, next.sessionVersion, 12 * 60 * 60_000)
      : undefined;
    return res.json({ revokedBeforeMs: now, sessionProof, twoFactorProof });
  });

  // Custom Domain DNS Verification (TXT + CNAME lookup)
  app.post('/api/domains/verify', rateLimit(15, 60_000), requireAuth, requireTwoFactorIfEnabled, async (req: AuthRequest, res: Response) => {
    const { domain: rawDomain, txtToken, username } = req.body as {
      domain?: string;
      txtToken?: string;
      username?: string;
    };

    const check = validateCustomDomainHostname(String(rawDomain || ''));
    if (!check.valid) {
      return res.status(400).json({ verified: false, error: check.reason });
    }
    if (!username || !/^[a-z0-9_-]{1,32}$/.test(username)) {
      return res.status(400).json({ verified: false, error: 'Valid profile username required' });
    }
    if (!txtToken || !/^[a-zA-Z0-9_-]{8,64}$/.test(txtToken)) {
      return res.status(400).json({ verified: false, error: 'Invalid DNS verification token' });
    }

    const expectedTxtHost = `_void-verify.${check.domain}`;
    const expectedTxtValue = `void-verify=${txtToken}`;
    const foundTxt: string[] = [];
    const foundCname: string[] = [];
    let dnsError = '';

    try {
      const txtRecords = await Promise.race([
        dns.resolveTxt(expectedTxtHost),
        new Promise<string[][]>((_, reject) => setTimeout(() => reject(new Error('DNS lookup timed out')), 4500)),
      ]);
      for (const chunks of txtRecords) {
        foundTxt.push(chunks.join(''));
      }
    } catch (err) {
      dnsError = err instanceof Error ? err.message : 'TXT record lookup failed';
    }

    try {
      const cnameRecords = await Promise.race([
        dns.resolveCname(check.domain),
        new Promise<string[]>((_, reject) => setTimeout(() => reject(new Error('CNAME lookup timed out')), 4500)),
      ]);
      foundCname.push(...cnameRecords);
    } catch {
      // CNAME optional if TXT matches
    }

    const txtMatched = foundTxt.some((val) => val.trim() === expectedTxtValue);
    const cnameMatched = foundCname.some(
      (target) =>
        target.toLowerCase().replace(/\.$/, '') === 'cname.void.lol' ||
        target.toLowerCase().replace(/\.$/, '') === 'void.lol'
    );

    if (!txtMatched) {
      return res.json({
        verified: false,
        domain: check.domain,
        expectedTxtHost,
        expectedTxtValue,
        expectedCnameTarget: 'cname.void.lol',
        foundTxt,
        foundCname,
        cnameMatched,
        error: dnsError || `Add TXT record ${expectedTxtHost} = ${expectedTxtValue} to verify domain ownership.`,
      });
    }

    const verifiedAt = Date.now();
    const proofPayload = Buffer.from(
      JSON.stringify({ domain: check.domain, ownerUid: req.user!.uid, username, verifiedAt })
    ).toString('base64url');
    const verificationProof = `${proofPayload}.${signPayload(proofPayload)}`;

    const domainsMap = await readJsonFile<Record<string, VerifiedDomainEntry>>(DOMAINS_FILE, {});
    domainsMap[check.domain] = {
      domain: check.domain,
      username,
      ownerUid: req.user!.uid,
      txtToken,
      verifiedAt,
    };
    await writeJsonFile(DOMAINS_FILE, domainsMap);

    return res.json({
      verified: true,
      domain: check.domain,
      verifiedAt,
      verificationProof,
      foundTxt,
      foundCname,
      cnameMatched,
    });
  });

  // Sync mapped username for verified custom domains when user renames handle
  app.patch('/api/domains/sync-username', rateLimit(20, 60_000), requireAuth, requireTwoFactorIfEnabled, async (req: AuthRequest, res: Response) => {
    const { username } = req.body as { username?: string };
    if (!username || !/^[a-z0-9_-]{1,32}$/.test(username)) {
      return res.status(400).json({ error: 'Valid profile username required' });
    }
    const domainsMap = await readJsonFile<Record<string, VerifiedDomainEntry>>(DOMAINS_FILE, {});
    let updatedCount = 0;
    for (const key of Object.keys(domainsMap)) {
      if (domainsMap[key].ownerUid === req.user!.uid) {
        domainsMap[key].username = username;
        updatedCount += 1;
      }
    }
    if (updatedCount > 0) {
      await writeJsonFile(DOMAINS_FILE, domainsMap);
    }
    return res.json({ updatedCount });
  });

  // Remove custom domain routing entry on deletion
  app.delete('/api/domains/:domain', rateLimit(20, 60_000), requireAuth, requireTwoFactorIfEnabled, async (req: AuthRequest, res: Response) => {
    const check = validateCustomDomainHostname(String(req.params.domain || ''));
    if (!check.valid) {
      return res.status(400).json({ error: check.reason || 'Invalid domain' });
    }
    const domainsMap = await readJsonFile<Record<string, VerifiedDomainEntry>>(DOMAINS_FILE, {});
    const existing = domainsMap[check.domain];
    if (existing && !isBootstrapAdmin(req.user) && existing.ownerUid !== req.user!.uid) {
      return res.status(403).json({ error: 'Forbidden: you do not own this custom domain' });
    }
    if (existing) {
      delete domainsMap[check.domain];
      await writeJsonFile(DOMAINS_FILE, domainsMap);
    }
    return res.json({ deleted: true });
  });

  // Resolve incoming custom host header to mapped VOID.LOL username
  app.get('/api/domains/resolve', rateLimit(60, 60_000), async (req: Request, res: Response) => {
    const queryHost = typeof req.query.host === 'string' ? req.query.host : '';
    const rawHost = (queryHost || req.get('host') || '').split(':')[0].trim().toLowerCase();
    const check = validateCustomDomainHostname(rawHost);
    if (!check.valid) {
      return res.json({ customDomain: false });
    }
    const domainsMap = await readJsonFile<Record<string, VerifiedDomainEntry>>(DOMAINS_FILE, {});
    const match = domainsMap[check.domain];
    if (!match) {
      return res.json({ customDomain: false });
    }
    return res.json({
      customDomain: true,
      domain: match.domain,
      username: match.username,
    });
  });

  // Real Stripe Checkout Session creation (never fakes payment when unconfigured)
  app.post('/api/payments/checkout', rateLimit(15, 60_000), requireAuth, requireTwoFactorIfEnabled, async (req: AuthRequest, res: Response) => {
    const stripeKey = process.env.STRIPE_SECRET_KEY;
    if (!stripeKey) {
      return res.status(503).json({
        configured: false,
        error: 'Stripe checkout requires STRIPE_SECRET_KEY in server environment secrets. You can still activate Premium using an administrator-issued redeem code.',
      });
    }

    const appUrl = getAppBaseUrl(req);
    const unitAmountCents = 499; // Server-authoritative €4.99 lifetime price

    try {
      const body = new URLSearchParams({
        mode: 'payment',
        'line_items[0][price_data][currency]': 'eur',
        'line_items[0][price_data][product_data][name]': 'VOID.LOL Premium Lifetime',
        'line_items[0][price_data][unit_amount]': String(unitAmountCents),
        'line_items[0][quantity]': '1',
        success_url: `${appUrl}/dashboard/premium?checkout=success`,
        cancel_url: `${appUrl}/dashboard/premium?checkout=cancelled`,
        client_reference_id: req.user?.uid || '',
      });

      const stripeRes = await fetch('https://api.stripe.com/v1/checkout/sessions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${stripeKey}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: body.toString(),
      });

      const data = await stripeRes.json() as { url?: string; error?: { message?: string } };
      if (!stripeRes.ok || !data.url) {
        return res.status(502).json({ error: data.error?.message || 'Stripe session creation failed' });
      }
      return res.json({ url: data.url });
    } catch (err) {
      console.error('Stripe checkout error:', err);
      return res.status(500).json({ error: 'Unable to initiate checkout' });
    }
  });

  // Real Discord OAuth2 authorization URL generator
  app.get('/api/oauth/discord/url', rateLimit(20, 60_000), requireAuth, requireTwoFactorIfEnabled, (req: AuthRequest, res: Response) => {
    const clientId = process.env.DISCORD_CLIENT_ID;
    const clientSecret = process.env.DISCORD_CLIENT_SECRET;
    if (!clientId || !clientSecret) {
      return res.status(503).json({
        configured: false,
        error: 'Discord OAuth requires DISCORD_CLIENT_ID and DISCORD_CLIENT_SECRET in server environment secrets.',
      });
    }
    const appUrl = getAppBaseUrl(req);
    const state = crypto.randomBytes(24).toString('hex');
    discordStates.set(state, { uid: req.user!.uid, createdAt: Date.now() });

    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: `${appUrl}/api/oauth/discord/callback`,
      response_type: 'code',
      scope: 'identify',
      state,
    });
    return res.json({ url: `https://discord.com/api/oauth2/authorize?${params.toString()}` });
  });

  app.get('/api/oauth/discord/callback', async (req: Request, res: Response) => {
    const code = typeof req.query.code === 'string' ? req.query.code : '';
    const state = typeof req.query.state === 'string' ? req.query.state : '';
    const stateRecord = discordStates.get(state);
    discordStates.delete(state);

    if (!code || !stateRecord || Date.now() - stateRecord.createdAt > 10 * 60_000) {
      return res.status(400).send('Invalid or expired Discord OAuth state.');
    }

    const clientId = process.env.DISCORD_CLIENT_ID;
    const clientSecret = process.env.DISCORD_CLIENT_SECRET;
    if (!clientId || !clientSecret) {
      return res.status(503).send('Discord OAuth is not configured.');
    }

    const appUrl = getAppBaseUrl(req);
    try {
      const tokenRes = await fetch('https://discord.com/api/oauth2/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_id: clientId,
          client_secret: clientSecret,
          grant_type: 'authorization_code',
          code,
          redirect_uri: `${appUrl}/api/oauth/discord/callback`,
        }).toString(),
      });

      const tokenData = await tokenRes.json() as { access_token?: string };
      if (!tokenRes.ok || !tokenData.access_token) {
        return res.status(400).send('Discord token exchange failed.');
      }

      const userRes = await fetch('https://discord.com/api/users/@me', {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
      });
      const discordUser = await userRes.json() as { id?: string; username?: string; avatar?: string };
      if (!userRes.ok || !discordUser.id || !discordUser.username) {
        return res.status(400).send('Unable to fetch Discord profile.');
      }

      const avatarUrl = discordUser.avatar
        ? `https://cdn.discordapp.com/avatars/${discordUser.id}/${discordUser.avatar}.png`
        : '';

      const payloadObj = {
        uid: stateRecord.uid,
        discordId: discordUser.id,
        discordUsername: discordUser.username,
        discordAvatar: avatarUrl,
        exp: Date.now() + 5 * 60_000,
      };
      const payloadB64 = Buffer.from(JSON.stringify(payloadObj), 'utf8').toString('base64url');
      const sig = signPayload(payloadB64);

      const redirectParams = new URLSearchParams({
        discord_connected: '1',
        discord_payload: payloadB64,
        discord_sig: sig,
      });

      return res.redirect(`/dashboard/settings?${redirectParams.toString()}`);
    } catch {
      return res.status(500).send('Discord OAuth error.');
    }
  });

  // Verify signed Discord OAuth callback payload before writing to Firestore
  app.post('/api/oauth/discord/verify', rateLimit(20, 60_000), requireAuth, requireTwoFactorIfEnabled, (req: AuthRequest, res: Response) => {
    const { payload, sig } = req.body as { payload?: string; sig?: string };
    if (typeof payload !== 'string' || typeof sig !== 'string' || !payload || !sig) {
      return res.status(400).json({ error: 'Missing signed Discord verification payload' });
    }
    if (!verifySignedPayload(payload, sig)) {
      return res.status(403).json({ error: 'Invalid Discord verification signature' });
    }
    try {
      const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
        uid?: string;
        discordId?: string;
        discordUsername?: string;
        discordAvatar?: string;
        exp?: number;
      };
      if (!parsed.exp || parsed.exp < Date.now()) {
        return res.status(400).json({ error: 'Discord OAuth confirmation expired' });
      }
      if (parsed.uid !== req.user?.uid) {
        return res.status(403).json({ error: 'Discord OAuth confirmation belongs to another user' });
      }
      return res.json({
        valid: true,
        discordId: parsed.discordId || '',
        discordUsername: parsed.discordUsername || '',
        discordAvatar: parsed.discordAvatar || '',
      });
    } catch {
      return res.status(400).json({ error: 'Malformed Discord payload' });
    }
  });

  // Authorized live Discord presence lookup (bot Gateway cache only; never fakes data)
  app.get('/api/discord/presence/:discordId', rateLimit(60, 60_000), (req: Request, res: Response) => {
    const discordId = String(req.params.discordId || '').trim();
    if (!/^\d{15,22}$/.test(discordId)) {
      return res.status(400).json({ error: 'Invalid Discord user ID' });
    }
    const botConfigured = Boolean((process.env.DISCORD_BOT_TOKEN || '').trim());
    if (!botConfigured) {
      return res.json({
        configured: false,
        available: false,
        reason: 'Live Discord presence requires DISCORD_BOT_TOKEN in server environment secrets.',
        presence: null,
      });
    }
    const cached = discordPresenceCache.get(discordId);
    if (!cached) {
      return res.json({
        configured: true,
        available: false,
        reason: 'Offline or user is not in a mutual server with the VOID.LOL presence bot.',
        presence: null,
      });
    }
    return res.json({
      configured: true,
      available: true,
      presence: cached,
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  startDiscordPresenceGateway();

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`VOID.LOL server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
