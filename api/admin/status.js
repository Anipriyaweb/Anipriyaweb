import { getAuthState, isDatabaseConfigured, sendJson, verifySessionRequest } from '../_lib/store.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return sendJson(res, 405, { error: 'Method not allowed.' });
  }
  if (!isDatabaseConfigured()) {
    return sendJson(res, 200, {
      dbConfigured: false,
      needsSetup: false,
      authenticated: false,
      message: 'Connect free Upstash Redis in Vercel Storage to activate cloud database.',
    });
  }
  try {
    const authState = await getAuthState();
    const authenticated = await verifySessionRequest(req);
    return sendJson(res, 200, {
      dbConfigured: true,
      needsSetup: authState.needsSetup,
      authenticated,
    });
  } catch (err) {
    return sendJson(res, err.statusCode || 500, { error: err.message || 'Unable to check status.' });
  }
}
