// One-click claim links for truck owners.
//   POST {a:'make', restaurant_id, email?}  (admin)  -> { url }
//   GET  ?t=TOKEN                                     -> { name, claimed }
//   POST {a:'use', t}  (signed-in owner session)      -> links the signed-in email to the truck
//   POST {a:'text', restaurant_id, url, phone, consent:true, lang?} (admin) -> texts the claim link to an owner who asked for it
// Tokens are HMAC-signed with a key derived from ADMIN_SECRET, so they can never pass as admin tokens.
const crypto = require('crypto');
const { isAdmin, bearer, SUPABASE_URL, SERVICE_KEY } = require('./_lib/admin-auth');
const { sendSms } = require('./_lib/sms');

const ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6IndscHVndGVveWNvdXZ2bmhhbW5tIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzU4MzY3MjksImV4cCI6MjA5MTQxMjcyOX0.RndK-tL1KG7Yg23JxtMqRlv5rECd6ppJubwNwoM2d5g';
const SITE = 'https://www.559eats.com';
const DAYS = 30;

const key = () => crypto.createHmac('sha256', String(process.env.ADMIN_SECRET || '')).update('559eats-claim-link-v1').digest();

function sign(payload) {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', key()).update(body).digest('base64url');
  return `${body}.${sig}`;
}

function verify(token) {
  if (!token || !process.env.ADMIN_SECRET) return null;
  const [body, sig] = String(token).split('.');
  if (!body || !sig) return null;
  const expected = crypto.createHmac('sha256', key()).update(body).digest('base64url');
  const a = Buffer.from(sig), b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const p = JSON.parse(Buffer.from(body, 'base64url').toString());
    return p.k === 'claim' && p.exp > Date.now() ? p : null;
  } catch { return null; }
}

async function db(path, method = 'GET', body) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    method,
    headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}`, 'Content-Type': 'application/json', Prefer: 'return=representation' },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (r.status === 204) return null;
  const j = await r.json().catch(() => null);
  if (!r.ok) throw new Error((j && j.message) || `Database error ${r.status}`);
  return j;
}

// Save the owner's number as an approved contact for this truck, so their replies count as updates
async function linkProspect(digits, id, name, es, msg, language) {
  try {
    const e164 = '+1' + digits;
    const now = new Date().toISOString();
    const consent = { given: true, at: now, by: 'admin', how: 'Owner agreed on a phone call to get texts' };
    const turn = { role: 'agent', text: msg, at: now };
    const [pr] = (await db(`prospects?phone=eq.${encodeURIComponent(e164)}&select=id,status,restaurant_id,collected_data,conversation`)) || [];
    if (!pr) {
      await db('prospects', 'POST', [{ phone: e164, name, source: 'phone_call', status: 'approved', restaurant_id: id, uses_spanish: es, language: language || (es ? 'es' : 'en'), collected_data: { sms_consent: consent }, conversation: [turn] }]);
    } else if (pr.status !== 'opted_out' && (!pr.restaurant_id || pr.restaurant_id === id)) {
      await db(`prospects?id=eq.${pr.id}`, 'PATCH', { status: 'approved', restaurant_id: id, uses_spanish: es, language: language || (es ? 'es' : 'en'), collected_data: { ...(pr.collected_data || {}), sms_consent: consent }, conversation: [...(pr.conversation || []), turn], updated_at: now });
    }
  } catch (e) { console.error('claim-link prospect link', e); }
}

// "Mon to Fri 7am to 2pm, Sat 8am to 12pm" (closed days left out)
function summarizeHours(rows, es) {
  const DAYS_EN = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const SHORT = es ? ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'] : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const fmt = (t) => {
    if (!t) return '';
    let [h, m] = String(t).split(':').map(Number);
    const ap = h >= 12 ? 'pm' : 'am'; h = h % 12 || 12;
    return m ? `${h}:${String(m).padStart(2, '0')}${ap}` : `${h}${ap}`;
  };
  const by = DAYS_EN.map((d) => rows.find((r) => r.day_of_week === d));
  const key = (r) => (!r || r.is_closed || !r.open_time) ? null : `${fmt(r.open_time)}${es ? ' a ' : ' to '}${fmt(r.close_time)}`;
  const parts = [];
  for (let i = 0; i < 7; i++) {
    const k = key(by[i]);
    if (!k) continue;
    let j = i;
    while (j + 1 < 7 && key(by[j + 1]) === k) j++;
    parts.push(`${j > i ? SHORT[i] + (es ? ' a ' : ' to ') + SHORT[j] : SHORT[i]} ${k}`);
    i = j;
  }
  return parts.length ? parts.join(', ') : (es ? 'sin horario todavía' : 'no hours yet');
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  let b = req.body || {};
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch { b = {}; } }

  try {
    // Look up what a link is for (claim page)
    if (req.method === 'GET') {
      const p = verify(req.query.t);
      if (!p) return res.status(400).json({ error: 'This claim link is invalid or expired. Ask us for a new one at gabe@559eats.com.' });
      const [truck] = (await db(`restaurants?id=eq.${p.r}&select=id,name,neighborhood`)) || [];
      if (!truck) return res.status(404).json({ error: 'Truck not found.' });
      const owners = (await db(`owners?restaurant_id=eq.${p.r}&select=id`)) || [];
      return res.json({ name: truck.name, area: truck.neighborhood || '', claimed: owners.length > 0 });
    }
    if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

    // Admin makes a link
    if (b.a === 'make') {
      if (!isAdmin(req)) return res.status(401).json({ error: 'Admins only.' });
      if (!/^[0-9a-f-]{36}$/.test(String(b.restaurant_id || ''))) return res.status(400).json({ error: 'Missing truck.' });
      const [truck] = (await db(`restaurants?id=eq.${b.restaurant_id}&select=id,name`)) || [];
      if (!truck) return res.status(404).json({ error: 'Truck not found.' });
      const t = sign({ k: 'claim', r: truck.id, n: crypto.randomBytes(4).toString('hex'), exp: Date.now() + DAYS * 864e5 });
      return res.json({ url: `${SITE}/claim?t=${t}`, name: truck.name, days: DAYS });
    }

    // Admin texts a claim link to an owner who asked for it on a call
    // Ask a live vendor (who agreed to texts) which days they park at which spots.
    // Their reply goes to the texting assistant, which updates their hours and usual spot.
    if (b.a === 'ask_schedule') {
      if (!isAdmin(req)) return res.status(401).json({ error: 'Admins only.' });
      const id = String(b.restaurant_id || '');
      if (!/^[0-9a-f-]{36}$/.test(id)) return res.status(400).json({ error: 'Missing truck.' });
      const hour = Number(new Intl.DateTimeFormat('en-US', { hour: 'numeric', hour12: false, timeZone: 'America/Los_Angeles' }).format(new Date()));
      if (hour < 9 || hour >= 19) return res.status(409).json({ error: 'Quiet hours. Only text between 9am and 7pm.' });
      const [pr] = (await db(`prospects?restaurant_id=eq.${id}&select=id,phone,status,language,uses_spanish,collected_data,conversation&limit=1`)) || [];
      if (!pr || !pr.phone) return res.status(404).json({ error: 'No texting contact for this truck.' });
      const cd = pr.collected_data || {};
      const consent = (cd.website_application && cd.website_application.sms_consent === true) || (cd.sms_consent && cd.sms_consent.given === true) || pr.status === 'approved';
      if (pr.status === 'opted_out' || !consent) return res.status(409).json({ error: 'No permission to text this number.' });
      const [truck] = (await db(`restaurants?id=eq.${id}&select=name`)) || [];
      const name = (truck && truck.name) || 'your business';
      const es = b.lang ? (b.lang === 'es' || b.lang === 'es_only') : (pr.uses_spanish || pr.language === 'es');
      const msg = es
        ? `559eats: ¡Hola! Para que sus clientes siempre lo encuentren, ¿qué días se pone en cada lugar y en qué horario? Por ejemplo: "Lunes y martes en Cedar y Jensen de 3 a 10:30". Con eso actualizamos el mapa de ${name}. También puede llamar a este número y se lo actualizamos. Responda STOP para cancelar.`
        : `559eats: Hi! So customers can always find you, which days are you at each spot, and what hours? For example: "Mon and Tue at Cedar & Jensen, 3 to 10:30". We'll update ${name}'s map pin from that. You can also call this number to update it. Reply STOP to opt out.`;
      const r = await sendSms(pr.phone.replace(/^\+1/, ''), msg);
      await db('sms_log', 'POST', [{ restaurant_id: id, prospect_id: pr.id, direction: 'outbound', message: msg, phone: pr.phone, status: r.ok ? 'sent' : 'failed', kind: 'ask_schedule', provider_id: r.id, error: r.ok ? null : r.error }]).catch(() => {});
      if (!r.ok) return res.status(502).json({ error: `Text not sent: ${r.error}` });
      await db(`prospects?id=eq.${pr.id}`, 'PATCH', { conversation: [...(pr.conversation || []), { role: 'agent', text: msg, at: new Date().toISOString() }], updated_at: new Date().toISOString() }).catch(() => {});
      return res.status(200).json({ ok: true });
    }

    if (b.a === 'text') {
      if (!isAdmin(req)) return res.status(401).json({ error: 'Admins only.' });
      if (b.consent !== true) return res.status(400).json({ error: 'Only text owners who asked you to text them the link.' });
      const id = String(b.restaurant_id || '');
      if (!/^[0-9a-f-]{36}$/.test(id)) return res.status(400).json({ error: 'Missing truck.' });
      const url = String(b.url || '');
      const t = url.startsWith(`${SITE}/claim?t=`) ? url.slice(`${SITE}/claim?t=`.length) : '';
      const p = verify(t);
      if (!p || p.r !== id) return res.status(400).json({ error: 'Make a fresh claim link for this truck first.' });
      const digits = String(b.phone || '').replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');
      if (digits.length !== 10) return res.status(400).json({ error: 'Enter a 10-digit cell number.' });
      // Never text anyone who replied STOP
      const ten = (x) => String(x || '').replace(/\D/g, '').slice(-10);
      const opted = [
        ...((await db('prospects?status=eq.opted_out&select=phone&limit=5000')) || []),
        ...((await db('owners?sms_opt_out=is.true&select=phone&limit=5000')) || []),
      ];
      if (opted.some((o) => ten(o.phone) === digits)) return res.status(409).json({ error: 'This number replied STOP. Do not text it.' });
      const [truck] = (await db(`restaurants?id=eq.${id}&select=id,name`)) || [];
      if (!truck) return res.status(404).json({ error: 'Truck not found.' });
      // English always comes first; picking Español adds the Spanish version below it
      const esLang = b.lang === 'es' || b.lang === 'es_only';
      const link = `${url}${esLang ? '&lang=es' : ''}`;
      const en = `559eats: Hi, it's Gabriel! Here's your link to claim ${truck.name} on the map (free): ${link}\n\nNo time for that? Just text or call this number with your hours or where you're parked and we'll update the map for you. Questions? Call me at 559-666-4402. Reply STOP to opt out.`;
      const esText = `En español: ¡Hola, soy Gabriel! Con el link de arriba puede reclamar ${truck.name} en el mapa (gratis). ¿No tiene tiempo? Solo mándenos un mensaje o llame a este número con su horario o dónde está estacionado y nosotros actualizamos el mapa. ¿Preguntas? 559-666-4402.`;
      const paText = `Punjabi vich: Sat Sri Akal ji, main Gabriel haan! Upar wale link naal tusi ${truck.name} nu map te claim kar sakde ho (free). Time nahi? Bas is number te message ya call karke apne hours ya jagah dass deyo, asi map update kar deyange. Koi sawaal? 559-666-4402.`;
      const esOnly = `559eats: ¡Hola, soy Gabriel! Aquí está su link para reclamar ${truck.name} en el mapa (gratis): ${link}\n\n¿No tiene tiempo? Solo mándenos un mensaje o llame a este número con su horario o dónde está estacionado y nosotros actualizamos el mapa. ¿Preguntas? Llámeme al 559-666-4402. Responda STOP para cancelar.`;
      const msg = b.lang === 'es_only' ? esOnly : b.lang === 'es' ? `${en}\n\n${esText}` : b.lang === 'pa' ? `${en}\n\n${paText}` : `${en} ¿Prefiere español? Responda en español y le atendemos.`;
      const r = await sendSms(digits, msg);
      await db('sms_log', 'POST', [{ restaurant_id: id, direction: 'outbound', message: msg, phone: digits, status: r.ok ? 'sent' : 'failed', kind: 'claim_link_requested', provider_id: r.id, error: r.ok ? null : r.error }]).catch(() => {});
      if (!r.ok) return res.status(502).json({ error: `Text not sent: ${r.error}. Try again, or use Copy text instead.` });
      // Link this number to the truck so replies are treated as updates from that truck (hours, today's spot)
      await linkProspect(digits, id, truck.name, esLang, msg, esLang ? 'es' : b.lang === 'pa' ? 'pa' : 'en');
      return res.json({ ok: true });
    }

    // Admin jotted hours/spot on a call: text them back to confirm (plus the claim link)
    if (b.a === 'confirm') {
      if (!isAdmin(req)) return res.status(401).json({ error: 'Admins only.' });
      if (b.consent !== true) return res.status(400).json({ error: 'Only text owners who asked you to text them.' });
      const id = String(b.restaurant_id || '');
      if (!/^[0-9a-f-]{36}$/.test(id)) return res.status(400).json({ error: 'Missing truck.' });
      const digits = String(b.phone || '').replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');
      if (digits.length !== 10) return res.status(400).json({ error: 'Enter a 10-digit cell number.' });
      const ten = (x) => String(x || '').replace(/\D/g, '').slice(-10);
      const opted = [
        ...((await db('prospects?status=eq.opted_out&select=phone&limit=5000')) || []),
        ...((await db('owners?sms_opt_out=is.true&select=phone&limit=5000')) || []),
      ];
      if (opted.some((o) => ten(o.phone) === digits)) return res.status(409).json({ error: 'This number replied STOP. Do not text it.' });
      const [truck] = (await db(`restaurants?id=eq.${id}&select=id,name,address`)) || [];
      if (!truck) return res.status(404).json({ error: 'Truck not found.' });
      const hours = (await db(`hours?restaurant_id=eq.${id}&select=day_of_week,open_time,close_time,is_closed`)) || [];
      const es = b.lang === 'es' || b.lang === 'es_only';
      const hrs = summarizeHours(hours, es);
      const t = sign({ k: 'claim', r: truck.id, n: crypto.randomBytes(4).toString('hex'), exp: Date.now() + DAYS * 864e5 });
      const url = `${SITE}/claim?t=${t}${es ? '&lang=es' : ''}`;
      const spot = truck.address || (es ? 'sin ubicación' : 'no spot yet');
      // English always comes first; picking Español adds the Spanish version below it
      const hrsEn = summarizeHours(hours, false);
      const spotEn = truck.address || 'no spot yet';
      const en = `559eats: Hi, it's Gabriel! Thanks for talking with me. Here's what we have for ${truck.name}:\nHours: ${hrsEn}\nSpot: ${spotEn}\n\nIs that right? Reply YES, or text or call this number with any changes and we'll fix it. You can also claim your page here: ${url}\nQuestions? 559-666-4402. Reply STOP to opt out.`;
      const esText = `En español: Esto es lo que tenemos de ${truck.name}:\nHorario: ${hrs}\nUbicación: ${spot}\n¿Está bien? Conteste SÍ, o mándenos un mensaje o llame con cualquier cambio y lo arreglamos. Puede reclamar su página con el link de arriba.`;
      const paText = `Punjabi vich: Saade kol ${truck.name} di eh jaankari hai:\nHours: ${hrsEn}\nJagah: ${spotEn}\nKi eh theek hai? HAAN likh ke bhejo, ya jo badalna hai oh message ya call karke dass deyo, asi theek kar deyange. Upar wale link naal tusi apna page claim kar sakde ho.`;
      const esOnly = `559eats: ¡Hola, soy Gabriel! Gracias por hablar conmigo. Esto es lo que tenemos de ${truck.name}:\nHorario: ${hrs}\nUbicación: ${spot}\n\n¿Está bien? Conteste SÍ, o mándenos un mensaje o llame con cualquier cambio y lo arreglamos. También puede reclamar su página aquí: ${url}\n¿Preguntas? 559-666-4402. Responda STOP para cancelar.`;
      const msg = b.lang === 'es_only' ? esOnly : es ? `${en}\n\n${esText}` : b.lang === 'pa' ? `${en}\n\n${paText}` : `${en} ¿Prefiere español? Responda en español y le atendemos.`;
      const r = await sendSms(digits, msg);
      await db('sms_log', 'POST', [{ restaurant_id: id, direction: 'outbound', message: msg, phone: digits, status: r.ok ? 'sent' : 'failed', kind: 'confirm_details', provider_id: r.id, error: r.ok ? null : r.error }]).catch(() => {});
      if (!r.ok) return res.status(502).json({ error: `Text not sent: ${r.error}. Try again, or use Copy text instead.` });
      await linkProspect(digits, id, truck.name, es, msg, es ? 'es' : b.lang === 'pa' ? 'pa' : 'en');
      return res.json({ ok: true, message: msg });
    }

    // Owner uses a link after signing in (Google or email link)
    if (b.a === 'use') {
      const p = verify(b.t);
      if (!p) return res.status(400).json({ error: 'This claim link is invalid or expired. Ask us for a new one at gabe@559eats.com.' });
      const u = await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { apikey: ANON_KEY, Authorization: `Bearer ${bearer(req)}` } });
      const user = u.ok ? await u.json() : null;
      if (!user || !user.email) return res.status(401).json({ error: 'Please sign in again.' });
      const email = String(user.email).toLowerCase();

      const [truck] = (await db(`restaurants?id=eq.${p.r}&select=id,name`)) || [];
      if (!truck) return res.status(404).json({ error: 'Truck not found.' });
      const owners = (await db(`owners?restaurant_id=eq.${p.r}&select=id,email`)) || [];
      if (owners.some((o) => String(o.email || '').toLowerCase() === email)) return res.json({ success: true, name: truck.name, already: true });
      if (owners.length) return res.status(409).json({ error: `${truck.name} is already claimed. If that's a mistake, email gabe@559eats.com.` });
      const mine = (await db(`owners?email=eq.${encodeURIComponent(email)}&select=id,restaurant_id`)) || [];
      if (mine.length) return res.status(409).json({ error: `${email} already manages another truck. Sign in with a different account, or email gabe@559eats.com.` });

      const meta = user.user_metadata || {};
      await db('owners', 'POST', [{ restaurant_id: truck.id, email, name: meta.full_name || meta.name || null, auth_method: 'claim_link' }]);
      if (process.env.ADMIN_PHONE) {
        await sendSms(process.env.ADMIN_PHONE, `559eats: ${truck.name} was just claimed by ${email}.`).catch(() => {});
      }
      return res.json({ success: true, name: truck.name });
    }

    return res.status(400).json({ error: 'Unknown action.' });
  } catch (e) {
    console.error('claim-link', e);
    return res.status(500).json({ error: e.message || 'Something went wrong.' });
  }
};
