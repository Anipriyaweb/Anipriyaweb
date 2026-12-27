import {
  cleanStatus,
  listInquiries,
  readJsonBody,
  requireAdmin,
  saveInquiries,
  sendJson,
} from '../_lib/store.js';

function getId(req) {
  if (req.query && req.query.id) {
    return String(Array.isArray(req.query.id) ? req.query.id[0] : req.query.id).trim();
  }
  const url = String(req.url || '');
  const parts = url.split('?')[0].split('/').filter(Boolean);
  return parts[parts.length - 1] || '';
}

export default async function handler(req, res) {
  const ok = await requireAdmin(req, res);
  if (!ok) return;

  const id = getId(req);
  if (!id || id.length > 80) {
    return sendJson(res, 400, { error: 'Invalid inquiry ID.' });
  }

  try {
    if (req.method === 'PATCH') {
      const body = await readJsonBody(req, 4096);
      const nextStatus = cleanStatus(body.status);
      if (!nextStatus) {
        return sendJson(res, 400, { error: 'Invalid status. Use new, in_progress, or completed.' });
      }
      const list = await listInquiries();
      const idx = list.findIndex((item) => item.id === id);
      if (idx === -1) {
        return sendJson(res, 404, { error: 'Inquiry not found.' });
      }
      list[idx].status = nextStatus;
      list[idx].updatedAt = new Date().toISOString();
      await saveInquiries(list);
      return sendJson(res, 200, { ok: true, inquiry: list[idx] });
    }

    if (req.method === 'DELETE') {
      const list = await listInquiries();
      const filtered = list.filter((item) => item.id !== id);
      if (filtered.length === list.length) {
        return sendJson(res, 404, { error: 'Inquiry not found.' });
      }
      await saveInquiries(filtered);
      return sendJson(res, 200, { ok: true });
    }

    res.setHeader('Allow', 'PATCH, DELETE');
    return sendJson(res, 405, { error: 'Method not allowed.' });
  } catch (err) {
    return sendJson(res, err.statusCode || 500, { error: err.message || 'Could not update inquiry.' });
  }
}
