import {
  DEFAULT_SITE_SETTINGS,
  isDatabaseConfigured,
  isValidLogoDataUrl,
  loadSettings,
  mergeSettings,
  readJsonBody,
  requireAdmin,
  saveSettings,
  sendJson,
  setAdminPasscode,
} from './_lib/store.js';

export default async function handler(req, res) {
  if (req.method === 'GET') {
    if (!isDatabaseConfigured()) {
      return sendJson(res, 200, { settings: DEFAULT_SITE_SETTINGS, dbConfigured: false });
    }
    try {
      const settings = await loadSettings();
      return sendJson(res, 200, { settings, dbConfigured: true });
    } catch {
      return sendJson(res, 200, { settings: DEFAULT_SITE_SETTINGS, dbConfigured: false });
    }
  }

  if (req.method === 'PUT') {
    const ok = await requireAdmin(req, res);
    if (!ok) return;
    try {
      const body = await readJsonBody(req, 450000);
      const current = await loadSettings();
      const incoming = body.settings && typeof body.settings === 'object' ? body.settings : body;

      if (incoming.customLogo && !isValidLogoDataUrl(incoming.customLogo)) {
        return sendJson(res, 400, { error: 'Custom logo must be a PNG, JPG, or WEBP image under 250 KB.' });
      }

      const next = mergeSettings({
        ...current,
        ...incoming,
        customLogo: incoming.customLogo !== undefined ? incoming.customLogo : current.customLogo,
        packages: incoming.packages || current.packages,
      });

      await saveSettings(next);

      let passcodeUpdated = false;
      if (typeof body.newPasscode === 'string' && body.newPasscode.trim().length > 0) {
        await setAdminPasscode(body.newPasscode.trim());
        passcodeUpdated = true;
      }

      return sendJson(res, 200, { ok: true, settings: next, passcodeUpdated });
    } catch (err) {
      return sendJson(res, err.statusCode || 500, { error: err.message || 'Could not save settings.' });
    }
  }

  res.setHeader('Allow', 'GET, PUT');
  return sendJson(res, 405, { error: 'Method not allowed.' });
}
