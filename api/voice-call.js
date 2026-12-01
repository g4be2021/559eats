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
  const yes = (v) => v === true || /^(yes|true|si|sí)$/i.test(String(v || '').trim());
  const parseList = (v) => { try { const j = typeof v === 'string' ? JSON.parse(v) : v; return Array.isArray(j) ? j : []; } catch { return []; } };
  const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const hhmm = (v) => (typeof v === 'string' && /^\d{1,2}:\d{2}$/.test(v.trim()) ? v.trim().padStart(5, '0') : null);
  const schedule = parseList(d.hours_json).filter((x) => x && DAYS.includes(x.day)).map((x) => ({ day: x.day, open: hhmm(x.open), close: hhmm(x.close), closed: x.closed === true || !hhmm(x.open) }));
  const stops = parseList(d.stops_json).filter((x) => x && x.place && (DAYS.includes(x.day) || /^\d{4}-\d{2}-\d{2}$/.test(x.date || '')) && hhmm(x.start) && hhmm(x.end))
    .map((x) => ({ place: clip(x.place, 120), city: clip(x.city, 40) || undefined, day: DAYS.includes(x.day) ? x.day : undefined, date: x.date || undefined, start: hhmm(x.start), end: hhmm(x.end) }));
  const loc = clip(d.usual_location, 300);
  const info = {
    call_id: c.call_id, at: new Date().toISOString(), caller_type: clip(d.caller_type, 40),
    truck_name: clip(d.truck_name, 120), owner_name: clip(d.owner_name, 120), food_type: clip(d.food_type, 120),
    vendor_type: clip(d.vendor_type, 20), social: clip(d.social, 200), usual_location: loc, hours: clip(hours, 300),
    other_details: clip(d.other_details, 800), callback_ok: yes(d.callback_ok),
    recording_url: clip(c.recording_url, 500), summary, transcript: clip(c.transcript, 6000),
  };

  if (isVendor && from) {
    // Same fields the text sign-up fills, so the Approve button in the CRM works the same way.
    const fromCall = {
      business_name: info.truck_name, contact_name: info.owner_name, food_type: info.food_type,
      vendor_type: ['truck', 'trailer', 'cart', 'bike', 'stand', 'popup'].includes(info.vendor_type) ? info.vendor_type : '',
      cross_streets: loc, city: (loc.match(/,\s*([A-Za-z .]+?)(,\s*CA)?$/i) || [])[1] || '',
      schedule_notes: info.hours, social: info.social, other_details: info.other_details,
    };
    if (schedule.length) fromCall.schedule = schedule;
    if (stops.length) { fromCall.stops = stops; fromCall.location_changes = true; }
    if (info.callback_ok) fromCall.sms_consent = { given: true, via: 'phone_call', at: info.at, call_id: c.call_id };
    // never overwrite something we already have with a blank
    const merge = (old) => { const out = { ...(old || {}) }; for (const [k, v] of Object.entries(fromCall)) if (v !== '' && v != null && !(Array.isArray(v) && !v.length)) out[k] = v; out.phone_call = info; return out; };
    const ex = await sb(`prospects?phone=eq.${encodeURIComponent(from)}&select=id,name,status,collected_data`).then((r) => (r.ok ? r.json() : []));
    if (ex.length) {
      const patch = { collected_data: merge(ex[0].collected_data), updated_at: new Date().toISOString() };
      if (!ex[0].name && info.truck_name) patch.name = info.truck_name;
      if (['denied', 'not_interested'].includes(ex[0].status)) patch.status = 'pending'; // they called back to sign up
      await sb(`prospects?id=eq.${ex[0].id}`, { method: 'PATCH', body: JSON.stringify(patch) });
    } else {
      await sb('prospects', { method: 'POST', body: JSON.stringify({ name: info.truck_name || `Caller ${c.from_number || ''}`.trim(), phone: from, address: loc || null, source: 'phone_call', status: 'pending', collected_data: merge({}) }) });
    }
  }

  const admin = process.env.ADMIN_PHONE;
  if (admin) {
    const who = isVendor ? `Truck owner${info.truck_name ? ' (' + info.truck_name + ')' : ''}` : (info.caller_type || 'Caller');
    const msg = `559eats call: ${who} from ${c.from_number || 'unknown'}. ${summary || 'No summary.'}${isVendor ? ' Saved to New signups in the CRM for you to approve or deny.' + (info.callback_ok ? ' OK to text them.' : ' Did not OK texts, so call them back.') : ''}`.slice(0, 600);
    try { await sendSms(admin, msg); } catch (e) { console.error('voice alert sms failed', e); }
  }
  return res.status(200).json({ ok: true });
};
