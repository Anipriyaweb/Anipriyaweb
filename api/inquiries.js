import crypto from 'node:crypto';
import {
  cleanCurrency,
  cleanEmail,
  cleanMultiline,
  cleanNumber,
  cleanPhone,
  cleanRegion,
  cleanText,
  isDatabaseConfigured,
  listInquiries,
  readJsonBody,
  requireAdmin,
  saveInquiries,
  sendJson,
} from './_lib/store.js';

function makeOrderRef() {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const rand = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `ANP-${datePart}-${rand}`;
}

export default async function handler(req, res) {
  if (req.method === 'GET') {
    const ok = await requireAdmin(req, res);
    if (!ok) return;
    try {
      const inquiries = await listInquiries();
      return sendJson(res, 200, { inquiries });
    } catch (err) {
      return sendJson(res, err.statusCode || 500, { error: err.message || 'Could not load inquiries.' });
    }
  }

  if (req.method === 'POST') {
    if (!isDatabaseConfigured()) {
      return sendJson(res, 503, { error: 'Database not configured yet. Please connect free Upstash Redis in Vercel Storage.' });
    }
    try {
      const body = await readJsonBody(req, 16384);
      const customerName = cleanText(body.customerName, 120);
      const customerPhone = cleanPhone(body.customerPhone);
      if (!customerName || customerPhone.replace(/\D/g, '').length < 6) {
        return sendJson(res, 400, { error: 'Please enter a valid name and phone number.' });
      }

      const region = cleanRegion(body.region);
      const currency = cleanCurrency(body.currency);
      const totalAmount = cleanNumber(body.totalAmount ?? body.totalAmountInr, 0, 100000000);
      const totalAmountInr = cleanNumber(body.totalAmountInr ?? totalAmount, 0, 100000000);
      const city = cleanText(body.city, 100);
      const businessType = cleanText(body.businessType, 140);
      const itemsSummary = cleanText(
        body.itemsSummary || `Website Request: ${businessType || 'General'}${city ? ` (${city})` : ''}`,
        280,
      );

      const record = {
        id: crypto.randomUUID(),
        orderRef: makeOrderRef(),
        customerName,
        customerPhone,
        customerEmail: cleanEmail(body.customerEmail),
        city,
        businessType,
        region,
        currency,
        totalAmount,
        totalAmountInr,
        itemsSummary,
        notes: cleanMultiline(body.notes, 1500),
        status: 'new',
        createdAt: new Date().toISOString(),
      };

      const existing = await listInquiries();
      existing.unshift(record);
      await saveInquiries(existing);

      return sendJson(res, 201, {
        ok: true,
        order: { id: record.id, orderRef: record.orderRef, createdAt: record.createdAt },
      });
    } catch (err) {
      return sendJson(res, err.statusCode || 500, { error: err.message || 'Could not save inquiry.' });
    }
  }

  res.setHeader('Allow', 'GET, POST');
  return sendJson(res, 405, { error: 'Method not allowed.' });
}
