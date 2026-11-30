// AI phone receptionist (Retell AI) -> post-call webhook.
// When a call to the 559eats line ends, Retell sends the transcript and the details its
// analysis pulled out. We save truck owners as prospects for review and text the admin a summary.
// Callers did not opt in to texts on the call, so we never text them from here.
// Set in Vercel: RETELL_WEBHOOK_KEY (random string, also put in the webhook URL as ?key=...).
const { SUPABASE_URL, SERVICE_KEY } = require('./_lib/admin-auth');
const { sendSms, toE164 } = require('./_lib/sms');

const clip = (v, n = 300) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
const sb = (path, opts = {}) => fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
  ...opts,
  headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}`, 'Content-Type': 'application/json', Prefer: 'return=representation', ...(opts.headers || {}) },
});

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).end();
  const key = process.env.RETELL_WEBHOOK_KEY;
  if (!key || req.query.key !== key) return res.status(401).end();

  let b = req.body;
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch { b = {}; } }
  b = b || {};
  if (b.event !== 'call_analyzed' || !b.call) return res.status(200).json({ ok: true, skipped: b.event || 'none' });

  const c = b.call;
  const a = c.call_analysis || {};
  const d = a.custom_analysis_data || {};
  const from = toE164(c.from_number);
  const isVendor = d.caller_type === 'truck_owner' || !!d.truck_name;
  const hours = d.hours || d.hours_update;
  const summary = clip(a.call_summary, 600);
  const info = {
    call_id: c.call_id, at: new Date().toISOString(), caller_type: clip(d.caller_type, 40),
    truck_name: clip(d.truck_name, 120), owner_name: clip(d.owner_name, 120), food_type: clip(d.food_type, 120),
    usual_location: clip(d.usual_location, 300), hours: clip(hours, 300), callback_ok: d.callback_ok === true,
    summary, transcript: clip(c.transcript, 6000),
  };

  if (isVendor && from) {
    const ex = await sb(`prospects?phone=eq.${encodeURIComponent(from)}&select=id,collected_data`).then((r) => (r.ok ? r.json() : []));
    if (ex.length) {
      await sb(`prospects?id=eq.${ex[0].id}`, { method: 'PATCH', body: JSON.stringify({ collected_data: { ...(ex[0].collected_data || {}), phone_call: info }, updated_at: new Date().toISOString() }) });
    } else {
      await sb('prospects', { method: 'POST', body: JSON.stringify({ name: info.truck_name || null, phone: from, address: info.usual_location || null, source: 'phone_call', status: 'pending', collected_data: { phone_call: info } }) });
    }
  }

  const admin = process.env.ADMIN_PHONE;
  if (admin) {
    const who = isVendor ? `Truck owner${info.truck_name ? ' (' + info.truck_name + ')' : ''}` : (info.caller_type || 'Caller');
    const msg = `559eats call: ${who} from ${c.from_number || 'unknown'}. ${summary || 'No summary.'}${isVendor ? ' Saved to the review queue.' : ''}`.slice(0, 600);
    try { await sendSms(admin, msg); } catch (e) { console.error('voice alert sms failed', e); }
  }
  return res.status(200).json({ ok: true });
};
