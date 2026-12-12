import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import type { Express, Request, Response } from 'express';
import type { UserSession } from '../src/types/search.ts';

interface StoredUser {
  id: string;
  displayName: string;
  email: string;
  passwordHash: string;
  createdAt: number;
}

interface SessionTokenPayload {
  sid: string;
  uid: string;
  mode: 'guest' | 'user';
  displayName: string;
  email?: string;
  guestId?: string;
  iat: number;
  exp: number;
}

const SESSION_COOKIE_NAME = 'volox_sid';
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days
const EPHEMERAL_FALLBACK_KEY = crypto.randomBytes(32);

function getSigningSecret(): Buffer {
  const configured =
    process.env.VOLOX_SESSION_SECRET?.trim() ||
    process.env.SESSION_SECRET?.trim();
  if (configured && configured.length >= 16) {
    return crypto.createHash('sha256').update(configured).digest();
  }
  return EPHEMERAL_FALLBACK_KEY;
}

const memoryUsers = new Map<string, StoredUser>();
let loadedFromDisk = false;

function resolveStoreFilePath(): string {
  const primaryDir = path.resolve(process.cwd(), '.data');
  try {
    fs.mkdirSync(primaryDir, { recursive: true });
    const testPath = path.resolve(primaryDir, 'volox-users.json');
    if (testPath.startsWith(primaryDir + path.sep)) {
      return testPath;
    }
  } catch {
    // Fall back to OS temp directory when project dir is read-only
  }
  const tmpDir = path.resolve(os.tmpdir(), 'volox-auth-data');
  fs.mkdirSync(tmpDir, { recursive: true });
  return path.resolve(tmpDir, 'volox-users.json');
}

function loadUsersIntoMemory(): void {
  if (loadedFromDisk) return;
  loadedFromDisk = true;
  try {
    const filePath = resolveStoreFilePath();
    if (!fs.existsSync(filePath)) return;
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return;
    for (const item of parsed) {
      if (
        item &&
        typeof item === 'object' &&
        typeof (item as StoredUser).id === 'string' &&
        typeof (item as StoredUser).email === 'string' &&
        typeof (item as StoredUser).passwordHash === 'string' &&
        typeof (item as StoredUser).displayName === 'string'
      ) {
        const user = item as StoredUser;
        memoryUsers.set(user.email.toLowerCase(), user);
      }
    }
  } catch {
    // Continue with empty in-memory store if file cannot be read
  }
}

function persistUsersToDisk(): void {
  try {
    const filePath = resolveStoreFilePath();
    const dir = path.dirname(filePath);
    const tmpFile = path.resolve(dir, `volox-users-${process.pid}.tmp`);
    if (!tmpFile.startsWith(dir + path.sep)) return;
    const data = JSON.stringify(Array.from(memoryUsers.values()), null, 2);
    fs.writeFileSync(tmpFile, data, { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmpFile, filePath);
  } catch {
    // In-memory store remains active if filesystem is read-only
  }
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  try {
    const expectedBuf = Buffer.from(expectedHex, 'hex');
    const actualBuf = crypto.scryptSync(password, salt, expectedBuf.length);
    if (actualBuf.length !== expectedBuf.length) return false;
    return crypto.timingSafeEqual(actualBuf, expectedBuf);
  } catch {
    return false;
  }
}

function generateGuestId(): string {
  const digits = crypto.randomInt(100000, 999999);
  return `VX-${digits}`;
}

function signSessionToken(payload: SessionTokenPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

function verifySessionToken(token: string): SessionTokenPayload | null {
  if (!token || typeof token !== 'string') return null;
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return null;
  const encoded = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  if (!encoded || !sig) return null;

  try {
    const expectedSig = crypto
      .createHmac('sha256', getSigningSecret())
      .update(encoded)
      .digest('base64url');

    const sigBuf = Buffer.from(sig, 'utf8');
    const expectedBuf = Buffer.from(expectedSig, 'utf8');
    if (sigBuf.length !== expectedBuf.length) return null;
    if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

    const json = Buffer.from(encoded, 'base64url').toString('utf8');
    const parsed = JSON.parse(json) as SessionTokenPayload;
    if (
      !parsed ||
      typeof parsed.uid !== 'string' ||
      (parsed.mode !== 'guest' && parsed.mode !== 'user') ||
      typeof parsed.displayName !== 'string' ||
      typeof parsed.exp !== 'number'
    ) {
      return null;
    }
    if (Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  const pairs = cookieHeader.split(';');
  for (const pair of pairs) {
    const eqIdx = pair.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = pair.slice(0, eqIdx).trim();
    const val = pair.slice(eqIdx + 1).trim();
    if (key) {
      try {
        result[key] = decodeURIComponent(val);
      } catch {
        result[key] = val;
      }
    }
  }
  return result;
}

function setSessionCookie(res: Response, token: string): void {
  const cookieParts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    `Max-Age=${SESSION_TTL_SECONDS}`,
    'HttpOnly',
    'Secure',
    'SameSite=None',
    'Partitioned',
  ];
  res.setHeader('Set-Cookie', cookieParts.join('; '));
}

function buildGuestPayload(): SessionTokenPayload {
  const guestId = generateGuestId();
  const now = Date.now();
  return {
    sid: crypto.randomUUID(),
    uid: `guest_${guestId.toLowerCase()}`,
    mode: 'guest',
    displayName: 'Guest',
    guestId,
    iat: now,
    exp: now + SESSION_TTL_SECONDS * 1000,
  };
}

function buildUserPayload(user: StoredUser): SessionTokenPayload {
  const now = Date.now();
  return {
    sid: crypto.randomUUID(),
    uid: user.id,
    mode: 'user',
    displayName: user.displayName,
    email: user.email,
    iat: now,
    exp: now + SESSION_TTL_SECONDS * 1000,
  };
}

function toPublicSession(payload: SessionTokenPayload): UserSession {
  return {
    id: payload.uid,
    mode: payload.mode,
    displayName: payload.displayName,
    ...(payload.email ? { email: payload.email } : {}),
    ...(payload.guestId ? { guestId: payload.guestId } : {}),
    createdAt: payload.iat,
  };
}

function isTrustedRequest(req: Request): boolean {
  const requestedWith = req.headers['x-requested-with'];
  if (requestedWith === 'VoloX') return true;

  const origin = req.headers.origin;
  const hostHeader =
    (typeof req.headers['x-forwarded-host'] === 'string'
      ? req.headers['x-forwarded-host']
      : req.headers.host) || '';

  if (origin && hostHeader) {
    try {
      const originHost = new URL(origin).host;
      if (originHost === hostHeader.split(',')[0].trim()) {
        return true;
      }
    } catch {
      return false;
    }
  }
  return false;
}

export function resolveSessionFromRequest(req: Request): UserSession | null {
  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    const bearerToken = authHeader.slice(7).trim();
    const verified = verifySessionToken(bearerToken);
    if (verified) return toPublicSession(verified);
  }

  const cookies = parseCookies(req.headers.cookie);
  const cookieToken = cookies[SESSION_COOKIE_NAME];
  if (cookieToken) {
    const verified = verifySessionToken(cookieToken);
    if (verified) return toPublicSession(verified);
  }

  return null;
}

function normalizeEmail(raw: unknown): string {
  return typeof raw === 'string' ? raw.trim().toLowerCase() : '';
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) && email.length <= 160;
}

export function registerAuthRoutes(app: Express): void {
  loadUsersIntoMemory();

  app.get('/api/auth/session', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const existing = resolveSessionFromRequest(req);
    if (existing) {
      const cookies = parseCookies(req.headers.cookie);
      const authHeader = req.headers.authorization;
      const token =
        (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')
          ? authHeader.slice(7).trim()
          : '') ||
        cookies[SESSION_COOKIE_NAME] ||
        '';
      res.json({ session: existing, ...(token ? { token } : {}) });
      return;
    }

    const guestPayload = buildGuestPayload();
    const token = signSessionToken(guestPayload);
    setSessionCookie(res, token);
    res.json({ session: toPublicSession(guestPayload), token });
  });

  app.post('/api/auth/guest', (req, res) => {
    if (!isTrustedRequest(req)) {
      res.status(403).json({ error: 'Request could not be verified.' });
      return;
    }
    res.setHeader('Cache-Control', 'no-store');
    const guestPayload = buildGuestPayload();
    const token = signSessionToken(guestPayload);
    setSessionCookie(res, token);
    res.json({ session: toPublicSession(guestPayload), token });
  });

  app.post('/api/auth/register', (req, res) => {
    if (!isTrustedRequest(req)) {
      res.status(403).json({ error: 'Request could not be verified.' });
      return;
    }
    res.setHeader('Cache-Control', 'no-store');
    loadUsersIntoMemory();

    const body = req.body as {
      displayName?: unknown;
      email?: unknown;
      password?: unknown;
    };

    const displayName =
      typeof body?.displayName === 'string'
        ? body.displayName.trim().replace(/\s+/g, ' ')
        : '';
    const email = normalizeEmail(body?.email);
    const password = typeof body?.password === 'string' ? body.password : '';

    if (displayName.length < 2 || displayName.length > 50) {
      res
        .status(400)
        .json({ error: 'Please enter a display name between 2 and 50 characters.' });
      return;
    }

    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }

    if (password.length < 6 || password.length > 128) {
      res
        .status(400)
        .json({ error: 'Password must be between 6 and 128 characters.' });
      return;
    }

    if (memoryUsers.has(email)) {
      res
        .status(409)
        .json({ error: 'An account with this email already exists. Please log in.' });
      return;
    }

    const newUser: StoredUser = {
      id: `usr_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`,
      displayName,
      email,
      passwordHash: hashPassword(password),
      createdAt: Date.now(),
    };

    memoryUsers.set(email, newUser);
    persistUsersToDisk();

    const userPayload = buildUserPayload(newUser);
    const token = signSessionToken(userPayload);
    setSessionCookie(res, token);
    res.status(201).json({ session: toPublicSession(userPayload), token });
  });

  app.post('/api/auth/login', (req, res) => {
    if (!isTrustedRequest(req)) {
      res.status(403).json({ error: 'Request could not be verified.' });
      return;
    }
    res.setHeader('Cache-Control', 'no-store');
    loadUsersIntoMemory();

    const body = req.body as {
      email?: unknown;
      password?: unknown;
    };

    const email = normalizeEmail(body?.email);
    const password = typeof body?.password === 'string' ? body.password : '';

    if (!isValidEmail(email) || !password) {
      res.status(400).json({ error: 'Please enter your email and password.' });
      return;
    }

    const user = memoryUsers.get(email);
    if (!user) {
      // Constant-work dummy hash check to avoid user enumeration timing differences
      verifyPassword(
        password,
        '0123456789abcdef0123456789abcdef:' + '0'.repeat(128)
      );
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    if (!verifyPassword(password, user.passwordHash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const userPayload = buildUserPayload(user);
    const token = signSessionToken(userPayload);
    setSessionCookie(res, token);
    res.json({ session: toPublicSession(userPayload), token });
  });

  app.post('/api/auth/logout', (req, res) => {
    if (!isTrustedRequest(req)) {
      res.status(403).json({ error: 'Request could not be verified.' });
      return;
    }
    res.setHeader('Cache-Control', 'no-store');
    const guestPayload = buildGuestPayload();
    const token = signSessionToken(guestPayload);
    setSessionCookie(res, token);
    res.json({ session: toPublicSession(guestPayload), token });
  });
}
