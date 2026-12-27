import crypto from 'node:crypto';

const KEYS = {
  inquiries: 'anipriya:inquiries',
  settings: 'anipriya:settings',
  invoices: 'anipriya:invoices',
  adminAuth: 'anipriya:admin_auth',
  sessionSecret: 'anipriya:session_secret',
  rateLimitPrefix: 'anipriya:login_rl:',
};

export const DEFAULT_SITE_SETTINGS = {
  phone: '+91 83840 16508',
  waDigits: '918384016508',
  email: 'Anipriyaweb@gmail.com',
  address: 'वेबसाइट एवं डिजिटल ग्रोथ पार्टनर',
  bannerText: 'Global Launch Offer: Custom Websites & Multi-Currency Billing in INR, USD, GBP & AED!',
  bannerActive: false,
  customLogo: '',
  packages: {
    starter: {
      prices: { INR: 3499, USD: 299, GBP: 249, AED: 1099 },
      addons: { bilingual: 500, gstBilling: 3500, seo: 1000 },
    },
    growth: {
      prices: { INR: 6999, USD: 599, GBP: 499, AED: 2199 },
      addons: { bilingual: 49, gstBilling: 299, seo: 99 },
    },
    billing: {
      prices: { INR: 11999, USD: 999, GBP: 799, AED: 3699 },
      addons: { bilingual: 39, gstBilling: 249, seo: 79 },
    },
  },
  regionAddons: {
    IN: { bilingual: 500, gstBilling: 3500, seo: 1000 },
    US: { bilingual: 49, gstBilling: 299, seo: 99 },
    UK: { bilingual: 39, gstBilling: 249, seo: 79 },
    AE: { bilingual: 179, gstBilling: 1099, seo: 349 },
  },
};

function getRedisCreds() {
  const url = (process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || '').trim().replace(/\/+$/, '');
  const token = (process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || '').trim();
  if (!url || !token) return null;
  return { url, token };
}

export function isDatabaseConfigured() {
  return Boolean(getRedisCreds());
}

async function redisCommand(command) {
  const creds = getRedisCreds();
  if (!creds) {
    const err = new Error('Database not configured yet. Please connect free Upstash Redis in Vercel Storage.');
    err.statusCode = 503;
    throw err;
  }
  const response = await fetch(creds.url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${creds.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(command),
  });
  if (!response.ok) {
    const err = new Error('Database request failed. Please check your Redis connection.');
    err.statusCode = 502;
    throw err;
  }
  const payload = await response.json();
  if (payload && payload.error) {
    const err = new Error('Database returned an error.');
    err.statusCode = 502;
    throw err;
  }
  return payload.result;
}

export async function getJson(key, fallback) {
  const raw = await redisCommand(['GET', key]);
  if (!raw || typeof raw !== 'string') return fallback;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export async function setJson(key, value) {
  await redisCommand(['SET', key, JSON.stringify(value)]);
}

export function sendJson(res, status, data) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(data));
}

export async function readJsonBody(req, maxBytes = 400000) {
  if (req.body && typeof req.body === 'object') {
    return req.body;
  }
  if (typeof req.body === 'string') {
    return req.body ? JSON.parse(req.body) : {};
  }
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        const err = new Error('Request payload is too large.');
        err.statusCode = 413;
        reject(err);
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      const text = Buffer.concat(chunks).toString('utf8').trim();
      if (!text) return resolve({});
      try {
        resolve(JSON.parse(text));
      } catch {
        const err = new Error('Invalid JSON body.');
        err.statusCode = 400;
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

export function cleanText(value, maxLen = 200) {
  return String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

export function cleanMultiline(value, maxLen = 1500) {
  return String(value ?? '').replace(/\r\n/g, '\n').trim().slice(0, maxLen);
}

export function cleanPhone(value) {
  return String(value ?? '').replace(/[^\d+\-\s()]/g, '').trim().slice(0, 32);
}

export function cleanDigits(value, maxLen = 16) {
  return String(value ?? '').replace(/\D/g, '').slice(0, maxLen);
}

export function cleanEmail(value) {
  const email = String(value ?? '').trim().slice(0, 140);
  if (!email) return '';
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : '';
}

export function cleanNumber(value, min = 0, max = 100000000) {
  const n = Number(value);
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, Math.round(n * 100) / 100));
}

export function cleanCurrency(value) {
  const allowed = ['INR', 'USD', 'GBP', 'AED'];
  const c = String(value ?? 'INR').toUpperCase();
  return allowed.includes(c) ? c : 'INR';
}

export function cleanRegion(value) {
  const allowed = ['IN', 'US', 'UK', 'AE'];
  const r = String(value ?? 'IN').toUpperCase();
  return allowed.includes(r) ? r : 'IN';
}

export function cleanStatus(value) {
  const allowed = ['new', 'in_progress', 'completed'];
  const s = String(value ?? 'new').toLowerCase();
  return allowed.includes(s) ? s : null;
}

export function isValidLogoDataUrl(value) {
  if (!value) return true;
  if (typeof value !== 'string') return false;
  if (value.length > 360000) return false;
  return /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/.test(value);
}

export function hashPasscode(passcode) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(passcode, salt, 64).toString('hex');
  return { salt, hash };
}

export function verifyPasscodeHash(passcode, record) {
  if (!record || typeof record.salt !== 'string' || typeof record.hash !== 'string') {
    return false;
  }
  const derived = crypto.scryptSync(passcode, record.salt, 64);
  const stored = Buffer.from(record.hash, 'hex');
  if (derived.length !== stored.length) return false;
  return crypto.timingSafeEqual(derived, stored);
}

function timingSafeCompareStrings(a, b) {
  const hashA = crypto.createHash('sha256').update(String(a)).digest();
  const hashB = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export async function getAuthState() {
  const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
  const storedAuth = await getJson(KEYS.adminAuth, null);
  const configured = Boolean(storedAuth || envPasscode);
  const needsSetup = !configured;
  return { configured, needsSetup, hasStoredAuth: Boolean(storedAuth), hasEnvPasscode: Boolean(envPasscode) };
}

export async function verifyAdminPasscode(passcode) {
  const candidate = String(passcode ?? '').trim();
  if (candidate.length < 4 || candidate.length > 64) return false;
  const storedAuth = await getJson(KEYS.adminAuth, null);
  if (storedAuth) {
    return verifyPasscodeHash(candidate, storedAuth);
  }
  const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
  if (envPasscode) {
    return timingSafeCompareStrings(candidate, envPasscode);
  }
  return false;
}

export async function setAdminPasscode(passcode) {
  const clean = String(passcode ?? '').trim();
  if (clean.length < 6 || clean.length > 64) {
    const err = new Error('Passcode must be between 6 and 64 characters.');
    err.statusCode = 400;
    throw err;
  }
  await setJson(KEYS.adminAuth, hashPasscode(clean));
}

async function getSessionSecret() {
  const envSecret = (process.env.SESSION_SECRET || '').trim();
  if (envSecret.length >= 16) return envSecret;
  let stored = await redisCommand(['GET', KEYS.sessionSecret]);
  if (!stored || typeof stored !== 'string' || stored.length < 32) {
    stored = crypto.randomBytes(32).toString('hex');
    await redisCommand(['SET', KEYS.sessionSecret, stored]);
  }
  return stored;
}

export async function createSessionToken() {
  const secret = await getSessionSecret();
  const payload = {
    role: 'admin',
    iat: Date.now(),
    exp: Date.now() + 24 * 60 * 60 * 1000,
    jti: crypto.randomBytes(8).toString('hex'),
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export async function verifySessionRequest(req) {
  const authHeader = req.headers?.authorization || req.headers?.Authorization || '';
  if (typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) {
    return false;
  }
  const token = authHeader.slice(7).trim();
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return false;

  const secret = await getSessionSecret();
  const expected = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return false;
  }
  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (payload.role !== 'admin') return false;
    if (typeof payload.exp !== 'number' || Date.now() > payload.exp) return false;
    return true;
  } catch {
    return false;
  }
}

export async function requireAdmin(req, res) {
  if (!isDatabaseConfigured()) {
    sendJson(res, 503, { error: 'Database not configured yet. Please connect free Upstash Redis in Vercel Storage.' });
    return false;
  }
  const ok = await verifySessionRequest(req);
  if (!ok) {
    sendJson(res, 401, { error: 'Unauthorized. Please log in to the Admin Portal.' });
    return false;
  }
  return true;
}

export function getClientIpHash(req) {
  const fwd = req.headers?.['x-forwarded-for'] || '';
  const ip = (Array.isArray(fwd) ? fwd[0] : String(fwd)).split(',')[0].trim() || req.socket?.remoteAddress || 'unknown';
  return crypto.createHash('sha256').update(ip).digest('hex').slice(0, 16);
}

export async function checkLoginRateLimit(req) {
  const key = KEYS.rateLimitPrefix + getClientIpHash(req);
  const data = await getJson(key, { count: 0, lockUntil: 0 });
  const now = Date.now();
  if (data.lockUntil && now < data.lockUntil) {
    return { allowed: false, retryAfterSec: Math.ceil((data.lockUntil - now) / 1000) };
  }
  return { allowed: true, retryAfterSec: 0 };
}

export async function recordLoginFailure(req) {
  const key = KEYS.rateLimitPrefix + getClientIpHash(req);
  const data = await getJson(key, { count: 0, lockUntil: 0 });
  const now = Date.now();
  const baseCount = data.lockUntil && now >= data.lockUntil ? 0 : Number(data.count) || 0;
  const count = baseCount + 1;
  const lockUntil = count >= 5 ? now + 60000 : 0;
  await redisCommand(['SET', key, JSON.stringify({ count, lockUntil }), 'EX', '300']);
  return { remaining: Math.max(0, 5 - count), lockedSeconds: lockUntil ? 60 : 0 };
}

export async function clearLoginFailures(req) {
  const key = KEYS.rateLimitPrefix + getClientIpHash(req);
  await redisCommand(['DEL', key]);
}

export function mergeSettings(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const merged = JSON.parse(JSON.stringify(DEFAULT_SITE_SETTINGS));
  if (typeof src.phone === 'string' && src.phone.trim()) merged.phone = cleanPhone(src.phone);
  if (typeof src.waDigits === 'string' && src.waDigits.trim()) merged.waDigits = cleanDigits(src.waDigits, 16);
  if (typeof src.email === 'string' && cleanEmail(src.email)) merged.email = cleanEmail(src.email);
  if (typeof src.address === 'string' && src.address.trim()) merged.address = cleanText(src.address, 140);
  if (typeof src.bannerText === 'string') merged.bannerText = cleanText(src.bannerText, 240);
  if (typeof src.bannerActive === 'boolean') merged.bannerActive = src.bannerActive;
  if (typeof src.customLogo === 'string' && isValidLogoDataUrl(src.customLogo)) merged.customLogo = src.customLogo;

  ['starter', 'growth', 'billing'].forEach((pkg) => {
    const incoming = src.packages && src.packages[pkg] && src.packages[pkg].prices;
    if (incoming && typeof incoming === 'object') {
      ['INR', 'USD', 'GBP', 'AED'].forEach((curr) => {
        if (incoming[curr] !== undefined) {
          merged.packages[pkg].prices[curr] = cleanNumber(incoming[curr], 0, 10000000);
        }
      });
    }
  });
  return merged;
}

export async function listInquiries() {
  const items = await getJson(KEYS.inquiries, []);
  return Array.isArray(items) ? items : [];
}

export async function saveInquiries(items) {
  await setJson(KEYS.inquiries, items.slice(0, 500));
}

export async function loadSettings() {
  const raw = await getJson(KEYS.settings, null);
  return mergeSettings(raw);
}

export async function saveSettings(next) {
  await setJson(KEYS.settings, next);
}

export async function listInvoices() {
  const items = await getJson(KEYS.invoices, []);
  return Array.isArray(items) ? items : [];
}

export async function saveInvoices(items) {
  await setJson(KEYS.invoices, items.slice(0, 300));
}
