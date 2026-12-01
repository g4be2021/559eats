// Customer check-ins and star ratings for a truck.
// Anti-spam:
//  - Check-in needs the phone's GPS within ~250 m of the truck (live spot, a planned spot for today, or its usual spot).
//  - One check-in per phone per truck every 12 hours; caps per phone and per network per day.
//  - Only someone who checked in during the last 3 days can rate. One rating per phone per truck (a new one replaces the old).
//  - Stars count right away. Written comments stay hidden until Gabriel approves them in Admin > Live activity.
//  - Hidden honeypot field catches simple bots.
const crypto = require('crypto');
const { SUPABASE_URL, SERVICE_KEY } = require('./_lib/admin-auth');

const sb = (path, opts = {}) => fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
  ...opts,
  headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}`, 'Content-Type': 'application/json', Prefer: 'return=representation', ...(opts.headers || {}) },
}).then(async (r) => { const t = await r.text(); let j = null; try { j = t ? JSON.parse(t) : null; } catch { j = t; } if (!r.ok) throw new Error(typeof j === 'object' && j && j.message ? j.message : `db ${r.status}`); return j; });

const hash = (s) => crypto.createHash('sha256').update(String(s) + '|' + String(SERVICE_KEY).slice(-24)).digest('hex').slice(0, 40);
const ipOf = (req) => String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '').split(',')[0].trim();
const since = (h) => new Date(Date.now() - h * 3600e3).toISOString();
const uuid = /^[0-9a-f-]{36}$/i;

function meters(a, b, c, d) {
  const R = 6371000, r = Math.PI / 180;
  const x = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(x)));
}
function fresnoNow() {
  const now = new Date();
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', weekday: 'long', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(now).map((p) => [p.type, p.value]));
  return { day: parts.weekday, date: `${parts.year}-${parts.month}-${parts.day}` };
}

async function truckPoints(id) {
  const [t] = await sb(`restaurants?id=eq.${id}&is_active=eq.true&select=id,name,latitude,longitude,today_lat,today_lng,today_until`);
  if (!t) return null;
  const pts = [];
  if (t.today_lat && t.today_lng && t.today_until && new Date(t.today_until) > new Date()) pts.push([t.today_lat, t.today_lng]);
  if (t.latitude && t.longitude) pts.push([t.latitude, t.longitude]);
  const { day, date } = fresnoNow();
  const stops = await sb(`stops?restaurant_id=eq.${id}&or=(day_of_week.eq.${day},on_date.eq.${date})&select=latitude,longitude`);
  (stops || []).forEach((s) => s.latitude && s.longitude && pts.push([s.latitude, s.longitude]));
  return { truck: t, pts };
}

async function checkin(b, dev, ip) {
  const lat = Number(b.lat), lng = Number(b.lng), acc = Math.round(Number(b.accuracy) || 9999);
  if (!isFinite(lat) || !isFinite(lng)) return [400, { error: 'location_needed' }];
  if (acc > 150) return [400, { error: 'location_weak' }];
  const info = await truckPoints(b.restaurant_id);
  if (!info) return [404, { error: 'not_found' }];
  if (!info.pts.length) return [400, { error: 'no_spot' }];
  const dist = Math.min(...info.pts.map(([a, c]) => meters(lat, lng, a, c)));
  if (dist > 250 + Math.min(acc, 100)) return [400, { error: 'too_far', meters: dist }];

  // same phone, same truck, last 12 hours: reuse it
  const mine = await sb(`checkins?restaurant_id=eq.${b.restaurant_id}&device_hash=eq.${dev}&created_at=gte.${since(12)}&select=id&limit=1`);
  if (mine && mine.length) return [200, { ok: true, checkin_id: mine[0].id, again: true }];
  const [byDev, byIp] = await Promise.all([
    sb(`checkins?device_hash=eq.${dev}&created_at=gte.${since(24)}&select=id`),
    sb(`checkins?ip_hash=eq.${ip}&created_at=gte.${since(24)}&select=id`),
  ]);
  if ((byDev || []).length >= 8 || (byIp || []).length >= 20) return [429, { error: 'too_many' }];
  const [row] = await sb('checkins', { method: 'POST', body: JSON.stringify({ restaurant_id: b.restaurant_id, device_hash: dev, ip_hash: ip, distance_m: dist, accuracy_m: acc }) });
  return [200, { ok: true, checkin_id: row.id }];
}

async function review(b, dev, ip) {
  if (b.website) return [200, { ok: true }]; // honeypot: pretend it worked
  const rating = Math.round(Number(b.rating));
  if (!(rating >= 1 && rating <= 5)) return [400, { error: 'rating_needed' }];
  if (!uuid.test(String(b.checkin_id || ''))) return [403, { error: 'checkin_needed' }];
  const [c] = await sb(`checkins?id=eq.${b.checkin_id}&device_hash=eq.${dev}&created_at=gte.${since(72)}&select=id,restaurant_id`);
  if (!c || c.restaurant_id !== b.restaurant_id) return [403, { error: 'checkin_needed' }];
  const ipCount = await sb(`reviews?ip_hash=eq.${ip}&updated_at=gte.${since(24)}&select=id`);
  if ((ipCount || []).length >= 10) return [429, { error: 'too_many' }];
  const comment = String(b.comment || '').replace(/\s+/g, ' ').trim().slice(0, 500) || null;
  const name = String(b.name || '').replace(/[^\p{L}\p{N} .'-]/gu, '').trim().slice(0, 30) || null;
  const row = { restaurant_id: b.restaurant_id, checkin_id: c.id, device_hash: dev, ip_hash: ip, rating, comment, reviewer_name: name, status: 'live', comment_ok: false, updated_at: new Date().toISOString() };
  await sb('reviews?on_conflict=restaurant_id,device_hash', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=representation' }, body: JSON.stringify(row) });
  return [200, { ok: true, comment_pending: !!comment }];
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  let b = req.body; if (typeof b === 'string') { try { b = JSON.parse(b); } catch { b = {}; } } b = b || {};
  if (!uuid.test(String(b.restaurant_id || '')) || !/^[\w-]{16,64}$/.test(String(b.device || ''))) return res.status(400).json({ error: 'bad_request' });
  const dev = hash('d:' + b.device), ip = hash('i:' + ipOf(req));
  try {
    const [code, out] = b.a === 'checkin' ? await checkin(b, dev, ip) : b.a === 'review' ? await review(b, dev, ip) : [400, { error: 'bad_request' }];
    return res.status(code).json(out);
  } catch (e) {
    console.error('visit error', e);
    return res.status(500).json({ error: 'server' });
  }
};
