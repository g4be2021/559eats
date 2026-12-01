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

// ---- Calls from trucks already on the map: apply hours / spot changes, like a text update ----
const inRegion = (lat, lng) => lat >= 35.7 && lat <= 37.6 && lng >= -121.0 && lng <= -118.7;
async function geocode(place, city) {
  const key = process.env.GOOGLE_MAPS_API_KEY; if (!key || !place) return null;
  const q = `${place}, ${city || 'Fresno'}, CA`;
  // Same Places lookup the site's address search uses
  const r = await fetch(`https://maps.googleapis.com/maps/api/place/findplacefromtext/json?input=${encodeURIComponent(q)}&inputtype=textquery&fields=formatted_address,geometry/location&locationbias=circle:60000@36.78,-119.75&key=${key}`).then((x) => x.json()).catch(() => null);
  const g = r && r.candidates && r.candidates[0];
  if (!g || !g.geometry || !inRegion(g.geometry.location.lat, g.geometry.location.lng)) return null;
  return { lat: g.geometry.location.lat, lng: g.geometry.location.lng, formatted: String(g.formatted_address || place).replace(/, USA$/, '') };
}
async function findListing(from) {
  const ten = String(from).replace(/\D/g, '').slice(-10);
  const pr = await sb(`prospects?phone=eq.${encodeURIComponent(from)}&restaurant_id=not.is.null&select=id,restaurant_id&limit=1`).then((r) => (r.ok ? r.json() : []));
  if (pr.length) return pr[0].restaurant_id;
  const rs = await sb('restaurants?phone=not.is.null&is_active=eq.true&select=id,phone&limit=3000').then((r) => (r.ok ? r.json() : []));
  const hit = rs.find((x) => String(x.phone).replace(/\D/g, '').slice(-10) === ten);
  return hit ? hit.id : null;
}
async function applyCallUpdate(restaurantId, schedule, stops, newSpot, city) {
  const done = [];
  for (const d of schedule) {
    await sb(`hours?restaurant_id=eq.${restaurantId}&day_of_week=eq.${d.day}`, { method: 'DELETE' });
    await sb('hours', { method: 'POST', body: JSON.stringify({ restaurant_id: restaurantId, day_of_week: d.day, open_time: d.closed ? null : d.open, close_time: d.closed ? null : d.close, is_closed: !!d.closed }) });
  }
  if (schedule.length) done.push('hours (' + schedule.map((d) => d.day.slice(0, 3)).join(', ') + ')');
  const rows = [];
  for (const x of stops) {
    const g = await geocode(x.place, x.city || city);
    if (g) rows.push({ restaurant_id: restaurantId, day_of_week: x.day || null, on_date: x.date || null, start_time: x.start, end_time: x.end, label: x.place, latitude: g.lat, longitude: g.lng });
  }
  if (rows.length) { await sb('stops', { method: 'POST', body: JSON.stringify(rows) }); done.push(rows.length + ' planned spot' + (rows.length === 1 ? '' : 's')); }
  if (stops.length > rows.length) done.push((stops.length - rows.length) + ' spot(s) not found on the map');
  const patch = { updated_at: new Date().toISOString() };
  if (newSpot) {
    const g = await geocode(newSpot, city);
    if (g) { Object.assign(patch, { address: g.formatted, latitude: g.lat, longitude: g.lng }); done.push('usual spot: ' + g.formatted); }
    else done.push('usual spot not found: ' + newSpot);
  }
  if (done.length) { patch.last_confirmed_at = new Date().toISOString(); if (schedule.length) patch.hours_source = 'owner'; }
  await sb(`restaurants?id=eq.${restaurantId}`, { method: 'PATCH', body: JSON.stringify(patch) });
  return done;
}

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

  let updated = null;
  const listingId = isVendor && from ? await findListing(from) : null;
  if (listingId && (yes(d.is_update) || schedule.length || stops.length || clip(d.new_usual_spot, 200))) {
    try {
      updated = await applyCallUpdate(listingId, schedule, stops, clip(d.new_usual_spot, 200), (loc.match(/,\s*([A-Za-z .]+?)(,\s*CA)?$/i) || [])[1] || '');
      await sb('crm_activity', { method: 'POST', body: JSON.stringify([{ restaurant_id: listingId, outcome: 'note', note: `Called the AI line to update: ${updated.join('; ') || 'nothing we could apply'}. ${summary}`.slice(0, 900), by: 'Claudia (phone)' }]) });
    } catch (e) { console.error('call update failed', e); updated = ['could not apply, check the call']; }
  }
  if (isVendor && from && !listingId) {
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
    const msg = `559eats call: ${who} from ${c.from_number || 'unknown'}. ${summary || 'No summary.'}${updated ? ' Listing updated from the call: ' + (updated.join('; ') || 'nothing to change') + '.' : isVendor && !listingId ? ' Saved to New signups in the CRM for you to approve or deny.' + (info.callback_ok ? ' OK to text them.' : ' Did not OK texts, so call them back.') : ''}`.slice(0, 600);
    try { await sendSms(admin, msg); } catch (e) { console.error('voice alert sms failed', e); }
  }
  return res.status(200).json({ ok: true });
};
