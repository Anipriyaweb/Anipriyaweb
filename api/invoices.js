import {
  cleanCurrency,
  cleanEmail,
  cleanMultiline,
  cleanNumber,
  cleanPhone,
  cleanText,
  listInvoices,
  readJsonBody,
  requireAdmin,
  saveInvoices,
  sendJson,
} from './_lib/store.js';

export default async function handler(req, res) {
  const ok = await requireAdmin(req, res);
  if (!ok) return;

  try {
    if (req.method === 'GET') {
      const invoices = await listInvoices();
      return sendJson(res, 200, { invoices });
    }

    if (req.method === 'POST') {
      const body = await readJsonBody(req, 64000);
      const invNo = cleanText(body.invNo, 64);
      if (!invNo) {
        return sendJson(res, 400, { error: 'Document number is required.' });
      }
      const rawItems = Array.isArray(body.items) ? body.items.slice(0, 40) : [];
      const items = rawItems.map((it) => ({
        desc: cleanText(it.desc, 200) || 'Service',
        hsn: cleanText(it.hsn, 30) || '998314',
        qty: cleanNumber(it.qty, 0, 100000),
        rate: cleanNumber(it.rate, 0, 100000000),
      }));

      const rec = {
        invNo,
        docType: cleanText(body.docType, 60) || 'TAX INVOICE (GST)',
        curr: cleanCurrency(body.curr),
        invDate: cleanText(body.invDate, 20),
        invDue: cleanText(body.invDue, 20),
        invStatus: cleanText(body.invStatus, 40) || 'Pending',
        clName: cleanText(body.clName, 140) || 'Client',
        clPhone: cleanPhone(body.clPhone),
        clEmail: cleanEmail(body.clEmail),
        clGstin: cleanText(body.clGstin, 60),
        clAddr: cleanText(body.clAddr, 240),
        coGstin: cleanText(body.coGstin, 60),
        coPayInfo: cleanText(body.coPayInfo, 200),
        taxType: cleanText(body.taxType, 30) || 'none',
        taxRate: cleanNumber(body.taxRate, 0, 50),
        discount: cleanNumber(body.discount, 0, 100000000),
        rawDisc: cleanNumber(body.rawDisc, 0, 100000000),
        discMode: body.discMode === 'pct' ? 'pct' : 'flat',
        advance: cleanNumber(body.advance, 0, 100000000),
        grandTotal: cleanNumber(body.grandTotal, 0, 100000000),
        notes: cleanMultiline(body.notes, 1000),
        items,
        savedAt: new Date().toISOString(),
      };

      const saved = (await listInvoices()).filter((x) => x.invNo !== rec.invNo);
      saved.unshift(rec);
      await saveInvoices(saved);
      return sendJson(res, 201, { ok: true, invoice: rec });
    }

    if (req.method === 'DELETE') {
      const invNo = cleanText(req.query?.invNo || new URL(req.url, 'http://localhost').searchParams.get('invNo'), 64);
      if (!invNo) {
        return sendJson(res, 400, { error: 'Document number is required.' });
      }
      const saved = await listInvoices();
      const filtered = saved.filter((x) => x.invNo !== invNo);
      if (filtered.length === saved.length) {
        return sendJson(res, 404, { error: 'Document not found.' });
      }
      await saveInvoices(filtered);
      return sendJson(res, 200, { ok: true });
    }

    res.setHeader('Allow', 'GET, POST, DELETE');
    return sendJson(res, 405, { error: 'Method not allowed.' });
  } catch (err) {
    return sendJson(res, err.statusCode || 500, { error: err.message || 'Invoice request failed.' });
  }
}
