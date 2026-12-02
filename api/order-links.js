// Order and delivery links for a truck (DoorDash, Uber Eats, online ordering...).
// Vendors can add links, but a link only shows on the site after it is checked:
//   1. We open the link and make sure it's a real ordering site (known host).
//   2. The page must name this truck, and say a Central Valley city (or match the truck's phone).
// If the automatic check can't confirm it, the link waits for an admin in "Links to check".
//
//   POST {a:'add', restaurant_id, url}          owner of that truck, admin, or the texting assistant -> saves + checks
//   POST {a:'check', restaurant_id}             same callers -> re-checks pending links
//   POST {a:'remove', restaurant_id, url}       owner or admin
//   POST {a:'set', restaurant_id, url, status}  admin only: 'verified' or 'rejected' after looking it up by hand
//   GET  ?a=pending                             admin only: links waiting for review
const { isAdmin, ownerFromRequest, SUPABASE_URL, SERVICE_KEY } = require('./_lib/admin-auth');

const H = { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}`, 'Content-Type': 'application/json' };
const db = async (path, method = 'GET', body) => {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, { method, headers: { ...H, Prefer: 'return=representation' }, body: body ? JSON.stringify(body) : undefined });
  const t = await r.text();
  if (!r.ok) throw new Error(t.slice(0, 200));
  return t ? JSON.parse(t) : null;
};

// Known ordering sites. type decides the label and whether it counts as delivery.
const HOSTS = [
  [/(^|\.)doordash\.com$/, 'doordash'], [/(^|\.)order\.online$/, 'doordash'],
  [/(^|\.)ubereats\.com$/, 'ubereats'], [/(^|\.)postmates\.com$/, 'ubereats'],
  [/(^|\.)grubhub\.com$/, 'grubhub'], [/(^|\.)seamless\.com$/, 'grubhub'],
  [/(^|\.)toasttab\.com$/, 'online'], [/(^|\.)square\.site$/, 'online'], [/(^|\.)squareup\.com$/, 'online'],
  [/(^|\.)clover\.com$/, 'online'], [/(^|\.)chownow\.com$/, 'online'], [/(^|\.)ordering\.app$/, 'online'],
  [/(^|\.)menufy\.com$/, 'online'], [/(^|\.)popmenu\.com$/, 'online'], [/(^|\.)bentobox\.com$/, 'online'],
];
const CITIES = /fresno|clovis|madera|sanger|selma|reedley|kerman|fowler|kingsburg|visalia|tulare|hanford|merced|dinuba|parlier|orange cove|lemoore|porterville|chowchilla|mendota|firebaugh|coalinga|malaga|caruthers|\b93[2-7]\d\d\b/i;

function clean(u) {
  let s = String(u || '').trim();
  if (!s) return null;
  if (!/^https?:\/\//i.test(s)) s = 'https://' + s;
  try { const x = new URL(s); x.hash = ''; ['utm_source', 'utm_medium', 'utm_campaign', 'igsh', 'igshid'].forEach((k) => x.searchParams.delete(k)); return x.toString(); } catch { return null; }
}
const hostType = (url) => { const h = new URL(url).hostname.toLowerCase(); const m = HOSTS.find(([re]) => re.test(h)); return m ? m[1] : null; };
const words = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9 ]/g, ' ')
  .split(/\s+/).filter((w) => w.length > 2 && !['the', 'and', 'food', 'truck', 'trailer', 'taco', 'tacos', 'cart', 'llc', 'inc', 'mexican', 'kitchen', 'grill'].includes(w));

async function check(link, truck) {
  const out = { ...link, checked_at: new Date().toISOString() };
  const type = hostType(link.url);
  if (!type) return { ...out, status: 'review', reason: 'Not a known ordering site. Look it up by hand.' };
  out.type = type;
  let html = '', code = 0;
  try {
    const r = await fetch(link.url, { redirect: 'follow', headers: { 'User-Agent': 'Mozilla/5.0 (compatible; 559eats-linkcheck/1.0; +https://www.559eats.com)', Accept: 'text/html' }, signal: AbortSignal.timeout(9000) });
    code = r.status; html = (await r.text()).slice(0, 600000);
    if (r.url && hostType(r.url) == null) return { ...out, status: 'review', reason: `Link sends people to ${new URL(r.url).hostname}, not an ordering site.` };
  } catch (e) { return { ...out, status: 'review', reason: 'Could not open the link (timed out). Look it up by hand.' }; }
  if (code === 404 || code === 410) return { ...out, status: 'rejected', reason: 'Page not found. The link is dead.' };
  if (code !== 200) return { ...out, status: 'review', reason: `Site blocked our check (code ${code}). Look it up by hand.` };
  const text = html.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ');
  const title = (text.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || '';
  const page = words(text.replace(/<[^>]+>/g, ' ')).join(' ');
  const need = words(truck.name);
  const hits = need.filter((w) => page.includes(w));
  const nameOk = need.length ? hits.length / need.length >= 0.6 : false;
  const digits = String(truck.phone || '').replace(/\D/g, '').slice(-10);
  const phoneOk = digits.length === 10 && text.replace(/\D/g, '').includes(digits);
  const placeOk = CITIES.test(text);
  if (nameOk && (placeOk || phoneOk)) return { ...out, status: 'verified', reason: `Page shows "${title.replace(/\s+/g, ' ').trim().slice(0, 80)}"${phoneOk ? ' with their phone' : ''}.` };
  return { ...out, status: 'review', reason: nameOk ? 'Name matches but no Central Valley city on the page. Check it is the same business.' : `Page title "${title.replace(/\s+/g, ' ').trim().slice(0, 60)}" doesn't clearly match ${truck.name}. Check by hand.` };
}

async function runChecks(id) {
  const [t] = (await db(`restaurants?id=eq.${id}&select=id,name,phone,order_links`)) || [];
  if (!t) throw new Error('Truck not found');
  const links = Array.isArray(t.order_links) ? t.order_links : [];
  const next = [];
  for (const l of links) next.push(l.status === 'pending' ? await check(l, t) : l);
  await db(`restaurants?id=eq.${id}`, 'PATCH', { order_links: next });
  return next;
}

async function canEdit(req, id) {
  if (isAdmin(req)) return true;
  const s = req.headers['x-admin-secret'];
  if (s && process.env.VENDOR_SMS_ADMIN_SECRET && s === process.env.VENDOR_SMS_ADMIN_SECRET) return true; // texting assistant
  const owners = await ownerFromRequest(req);
  return owners.some((o) => o.restaurant_id === id);
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (req.method === 'GET') {
      if (!isAdmin(req)) return res.status(401).json({ error: 'Admins only.' });
      const rows = (await db(`restaurants?order_links=cs.${encodeURIComponent('[{"status":"review"}]')}&select=id,name,phone,neighborhood,order_links&limit=200`)) || [];
      const pend = (await db(`restaurants?order_links=cs.${encodeURIComponent('[{"status":"pending"}]')}&select=id,name,phone,neighborhood,order_links&limit=200`)) || [];
      const all = [...rows, ...pend.filter((p) => !rows.some((r) => r.id === p.id))];
      return res.json(all.flatMap((r) => r.order_links.filter((l) => l.status === 'review' || l.status === 'pending').map((l) => ({ restaurant_id: r.id, name: r.name, phone: r.phone, area: r.neighborhood, ...l }))));
    }
    if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
    let b = req.body || {};
    if (typeof b === 'string') { try { b = JSON.parse(b); } catch { b = {}; } }
    const id = String(b.restaurant_id || '');
    if (!/^[0-9a-f-]{36}$/i.test(id)) return res.status(400).json({ error: 'Missing truck.' });

    if (b.a === 'set') {
      if (!isAdmin(req)) return res.status(401).json({ error: 'Admins only.' });
      if (!['verified', 'rejected'].includes(b.status)) return res.status(400).json({ error: 'Bad status.' });
      const [t] = (await db(`restaurants?id=eq.${id}&select=order_links`)) || [];
      const links = (t && t.order_links || []).map((l) => l.url === b.url ? { ...l, status: b.status, reason: b.status === 'verified' ? 'Checked by hand by 559eats.' : (b.reason || 'Could not confirm this is their page.'), checked_at: new Date().toISOString() } : l);
      await db(`restaurants?id=eq.${id}`, 'PATCH', { order_links: links });
      return res.json({ ok: true, links });
    }

    if (!(await canEdit(req, id))) return res.status(401).json({ error: 'Not allowed.' });
    if (b.a === 'add') {
      const url = clean(b.url);
      if (!url) return res.status(400).json({ error: "That doesn't look like a link." });
      const [t] = (await db(`restaurants?id=eq.${id}&select=order_links`)) || [];
      const links = (t && t.order_links) || [];
      if (links.length >= 8) return res.status(400).json({ error: 'You can add up to 8 links.' });
      if (!links.some((l) => l.url === url)) await db(`restaurants?id=eq.${id}`, 'PATCH', { order_links: [...links, { url, type: hostType(url) || 'other', status: 'pending', added_at: new Date().toISOString(), by: b.by || 'owner' }] });
      return res.json({ ok: true, links: await runChecks(id) });
    }
    if (b.a === 'check') return res.json({ ok: true, links: await runChecks(id) });
    if (b.a === 'remove') {
      const [t] = (await db(`restaurants?id=eq.${id}&select=order_links`)) || [];
      const links = ((t && t.order_links) || []).filter((l) => l.url !== clean(b.url) && l.url !== b.url);
      await db(`restaurants?id=eq.${id}`, 'PATCH', { order_links: links });
      return res.json({ ok: true, links });
    }
    return res.status(400).json({ error: 'Unknown action.' });
  } catch (e) {
    return res.status(500).json({ error: String(e.message || e).slice(0, 200) });
  }
};
