import {
  createSessionToken,
  getAuthState,
  isDatabaseConfigured,
  readJsonBody,
  sendJson,
  setAdminPasscode,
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
    if (!authState.needsSetup) {
      return sendJson(res, 403, { error: 'Admin passcode is already configured. Please sign in.' });
    }
    const body = await readJsonBody(req, 4096);
    const passcode = String(body.passcode || '').trim();
    if (passcode.length < 6 || passcode.length > 64) {
      return sendJson(res, 400, { error: 'Please choose a passcode between 6 and 64 characters.' });
    }
    await setAdminPasscode(passcode);
    const token = await createSessionToken();
    return sendJson(res, 201, { ok: true, token });
  } catch (err) {
    return sendJson(res, err.statusCode || 500, { error: err.message || 'Setup failed.' });
  }
}
