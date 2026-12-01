// Admin-only bridge from the outreach dashboard to the Supabase "vendor-sms" function
// (Vonage texting + AI intake + AI approval). Keeps that function's secret on the server.
const { isAdmin, SUPABASE_URL, SERVICE_KEY } = require('./_lib/admin-auth');
const { sendSms } = require('./_lib/sms');

const FN = 'https://wlpugteoycouvvnhamnm.supabase.co/functions/v1/vendor-sms';

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  if (!isAdmin(req)) return res.status(401).json({ error: 'Not signed in' });
  const secret = process.env.VENDOR_SMS_ADMIN_SECRET;
  if (!secret) return res.status(500).json({ error: 'VENDOR_SMS_ADMIN_SECRET is not set in Vercel' });

  let b = req.body;
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch { b = {}; } }
  b = b || {};

  // Admin sends one text to a vendor in an existing conversation (only vendors who agreed to texts)
  if (b.action === 'message' && b.prospect_id && b.text) {
    const H = { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}`, 'Content-Type': 'application/json' };
    const id = String(b.prospect_id);
    if (!/^[0-9a-f-]{36}$/i.test(id)) return res.status(400).json({ error: 'Bad signup id' });
    const [pr] = await (await fetch(`${SUPABASE_URL}/rest/v1/prospects?id=eq.${id}&select=id,phone,status,conversation,collected_data`, { headers: H })).json();
    if (!pr) return res.status(404).json({ error: 'Vendor not found' });
    const cd = pr.collected_data || {};
    const consent = (cd.website_application && cd.website_application.sms_consent === true) || (cd.sms_consent && cd.sms_consent.given === true) || pr.status === 'approved';
    if (pr.status === 'opted_out' || !consent) return res.status(409).json({ error: 'No permission to text this number.' });
    const text = String(b.text).slice(0, 600);
    const out = await sendSms(pr.phone, text);
    const now = new Date().toISOString();
    await fetch(`${SUPABASE_URL}/rest/v1/sms_log`, { method: 'POST', headers: H, body: JSON.stringify({ direction: 'outbound', message: text, phone: pr.phone, status: out.ok ? 'sent' : 'failed', kind: 'admin_reply', provider_id: out.id, error: out.error, prospect_id: pr.id }) });
    if (out.ok) await fetch(`${SUPABASE_URL}/rest/v1/prospects?id=eq.${pr.id}`, { method: 'PATCH', headers: H, body: JSON.stringify({ conversation: [...(pr.conversation || []), { role: 'agent', text, at: now }], updated_at: now }) });
    return res.status(out.ok ? 200 : 502).json({ ok: out.ok, error: out.error });
  }

  let route, payload;
  if (b.action === 'outreach' && Array.isArray(b.prospect_ids) && b.prospect_ids.length) {
    route = 'outreach';
    payload = { prospect_ids: b.prospect_ids.slice(0, 25) };
  } else if (b.action === 'review' && b.prospect_id) {
    route = 'review';
    payload = { prospect_id: b.prospect_id };
  } else if (b.action === 'live' && b.restaurant_id) {
    route = 'live';
    payload = { restaurant_id: String(b.restaurant_id) };
  } else if ((b.action === 'force_approve' || b.action === 'deny') && b.prospect_id) {
    route = b.action;
    payload = { prospect_id: String(b.prospect_id) };
  } else if (b.action === 'test' && b.to) {
    route = 'outreach';
    payload = { test_to: b.to };
  } else {
    return res.status(400).json({ error: 'Unknown action' });
  }

  const r = await fetch(`${FN}/${route}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-admin-secret': secret },
    body: JSON.stringify(payload),
  });
  const text = await r.text();
  res.setHeader('Content-Type', 'application/json');
  return res.status(r.status).send(text || '{}');
};
