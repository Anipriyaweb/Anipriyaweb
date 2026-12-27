import {
  checkLoginRateLimit,
  clearLoginFailures,
  createSessionToken,
  getAuthState,
  isDatabaseConfigured,
  readJsonBody,
  recordLoginFailure,
  sendJson,
  verifyAdminPasscode,
} from '../_lib/store.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return sendJson(res, 405, { error: 'Method not allowed.' });
  }
  if (!isDatabaseConfigured()) {
    return sendJson(res, 503, { error: 'Database not configured yet. Please connect free Upstash Redis in Vercel Storage.' });
  }
  try {
    const authState = await getAuthState();
    if (authState.needsSetup) {
      return sendJson(res, 409, { error: 'Please create your admin passcode first.', needsSetup: true });
    }
    const rl = await checkLoginRateLimit(req);
    if (!rl.allowed) {
      return sendJson(res, 429, {
        error: `Too many failed attempts. Please wait ${rl.retryAfterSec} seconds and try again.`,
        retryAfterSec: rl.retryAfterSec,
      });
    }
    const body = await readJsonBody(req, 4096);
    const ok = await verifyAdminPasscode(body.passcode);
    if (!ok) {
      const fail = await recordLoginFailure(req);
      return sendJson(res, 401, {
        error: fail.lockedSeconds
          ? 'Too many failed attempts. Locked for 60 seconds.'
          : `Incorrect passcode. ${fail.remaining} attempt(s) remaining.`,
        remaining: fail.remaining,
        lockedSeconds: fail.lockedSeconds,
      });
    }
    await clearLoginFailures(req);
    const token = await createSessionToken();
    return sendJson(res, 200, { ok: true, token });
  } catch (err) {
    return sendJson(res, err.statusCode || 500, { error: err.message || 'Sign-in failed.' });
  }
}
