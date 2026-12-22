// Shared helpers for the public map, browse and truck pages.
(function () {
  const TZ = 'America/Los_Angeles';
  const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // Current day name and minutes since midnight in Fresno time
  function nowLocal() {
    const parts = new Intl.DateTimeFormat('en-US', { timeZone: TZ, weekday: 'long', hour: 'numeric', minute: 'numeric', hour12: false }).formatToParts(new Date());
    const get = (t) => (parts.find((p) => p.type === t) || {}).value;
    const h = Number(get('hour')) % 24, m = Number(get('minute'));
    return { day: get('weekday'), minutes: h * 60 + m };
  }
  const toMin = (t) => { if (!t) return null; const [h, m] = String(t).split(':').map(Number); return h * 60 + (m || 0); };
  function fmtTime(t) {
    const mins = toMin(t); if (mins == null) return '';
    let h = Math.floor(mins / 60) % 24; const m = mins % 60; const ap = h >= 12 ? 'pm' : 'am';
    h = h % 12 || 12; return m ? `${h}:${String(m).padStart(2, '0')}${ap}` : `${h}${ap}`;
  }
  const future = (ts) => ts && new Date(ts).getTime() > Date.now();

  // ── Scheduled stops (planned spots by weekday or by date) ──
  const todayISO = () => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date());
  function laAt(dateStr, hhmm) {
    const [y, mo, d] = dateStr.split('-').map(Number), [h, mi] = String(hhmm).split(':').map(Number);
    const g = new Date(Date.UTC(y, mo - 1, d, h, mi || 0));
    const local = new Date(g.toLocaleString('en-US', { timeZone: TZ }));
    const asUtc = new Date(g.toLocaleString('en-US', { timeZone: 'UTC' }));
    return new Date(g.getTime() + (asUtc - local));
  }
  // Days off the vendor announced ahead of time (holidays). closed_dates is a list of YYYY-MM-DD.
  const closedOn = (r, dateStr) => !!(r && Array.isArray(r.closed_dates) && r.closed_dates.includes(dateStr));
  function stopsOn(r, dateStr, dayName) {
    if (closedOn(r, dateStr)) return [];
    const all = (r && r.stops) || [];
    const dated = all.filter((x) => x.on_date === dateStr);
    const list = dated.length ? dated : all.filter((x) => !x.on_date && x.day_of_week === dayName);
    return list.slice().sort((a, b) => toMin(a.start_time) - toMin(b.start_time));
  }
  // "Extra" stops are a second truck/cart: they get their own pin and don't move the main pin
  function stopsToday(r) { return stopsOn(r, todayISO(), nowLocal().day).filter((x) => !x.extra); }
  function extraSpots(r) {
    if (!r || (r.open_override === 'closed' && future(r.open_override_until))) return [];
    const m = nowLocal().minutes;
    return stopsOn(r, todayISO(), nowLocal().day).filter((x) => x.extra && m < toMin(x.end_time)).map((x) => ({ stop: x, open: m >= toMin(x.start_time) }));
  }
  function currentStop(r) {
    const m = nowLocal().minutes;
    return stopsToday(r).find((x) => m >= toMin(x.start_time) && m < toMin(x.end_time)) || null;
  }
  function nextStop(r) {
    const m = nowLocal().minutes;
    return stopsToday(r).find((x) => toMin(x.start_time) > m) || null;
  }
  // Stops for the next N days, for the truck page
  function upcomingStops(r, n) {
    const out = [];
    for (let i = 0; i < (n || 7); i++) {
      const dt = new Date(Date.now() + i * 864e5);
      const ds = new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(dt);
      const day = new Intl.DateTimeFormat('en-US', { timeZone: TZ, weekday: 'long' }).format(dt);
      const list = stopsOn(r, ds, day);
      if (list.length) out.push({ date: ds, day, label: i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : day, stops: list });
    }
    return out;
  }

  // Live "here now" location: posted by the owner, or a scheduled stop happening right now
  function liveSpot(r) {
    if (r && r.today_lat && r.today_lng && future(r.today_until)) {
      return { lat: r.today_lat, lng: r.today_lng, note: r.today_spot || '', until: r.today_until };
    }
    if (r && r.open_override === 'closed' && future(r.open_override_until)) return null;
    const st = currentStop(r);
    if (st) return { lat: st.latitude, lng: st.longitude, note: st.label, until: laAt(todayISO(), st.end_time).toISOString(), scheduled: true };
    return null;
  }
  // Vendors with more than one truck/cart open at the same time: every spot open now
  // (or opening at the same next time today) gets its own pin. The first one is the main pin.
  function sameTimeSpots(r) {
    if (!r) return [];
    if (r.today_lat && r.today_lng && future(r.today_until)) return [];
    if (r.open_override === 'closed' && future(r.open_override_until)) return [];
    const m = nowLocal().minutes, list = stopsToday(r);
    let group = list.filter((x) => m >= toMin(x.start_time) && m < toMin(x.end_time));
    if (!group.length) {
      const up = list.filter((x) => toMin(x.start_time) > m);
      if (up.length) { const s = toMin(up[0].start_time); group = up.filter((x) => toMin(x.start_time) === s); }
    }
    return group.length > 1 ? group : [];
  }
  // Announced days off, today through the next 14 days: ['2026-12-24', ...]
  function daysOff(r) {
    const a = todayISO(), b = new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date(Date.now() + 14 * 864e5));
    return ((r && r.closed_dates) || []).filter((d) => d >= a && d <= b).sort();
  }
  // Christmas Eve and Christmas: most trucks don't post holiday hours, so say so
  function holidayNote() { const d = todayISO().slice(5); return d >= '12-22' && d <= '12-25' ? 'Hours may change Dec 24 and 25. Check before you go.' : ''; }
  // Where to put the pin: live spot, then where they're headed next today, then the usual spot
  function position(r) {
    const live = liveSpot(r);
    if (live) return [live.lat, live.lng];
    const nx = nextStop(r);
    if (nx) return [nx.latitude, nx.longitude];
    if (r.home_based) { const a = homeArea(r); return a ? [a.lat, a.lng] : null; }
    if (r.latitude && r.longitude) return [r.latitude, r.longitude];
    return null;
  }

  // Home kitchens never get an exact pin. They show at the middle of their town or neighborhood,
  // so customers know roughly where they are without anyone's home address being on the map.
  // [name, lat, lng, radius in meters covering that town or neighborhood]
  const AREAS = [
    ['River Park', 36.8560, -119.7780, 2200], ['Tower District', 36.7655, -119.7975, 1600], ['Fig Garden', 36.8270, -119.8180, 2200],
    ['Southeast Fresno', 36.7300, -119.7350, 3500], ['South Fresno', 36.7050, -119.7750, 3000], ['West Fresno', 36.7200, -119.8150, 3000],
    ['North Fresno', 36.8400, -119.7850, 3500], ['Central Fresno', 36.7750, -119.7850, 3000], ['East Fresno', 36.7600, -119.7150, 3000], ['Downtown Fresno', 36.7360, -119.7890, 1500],
    ['Clovis', 36.8252, -119.7029, 5500], ['Sanger', 36.7080, -119.5560, 2500], ['Selma', 36.5708, -119.6121, 2500], ['Madera', 36.9613, -120.0607, 4500],
    ['Kerman', 36.7236, -120.0599, 2000], ['Reedley', 36.5963, -119.4504, 2800], ['Parlier', 36.6116, -119.5271, 1800], ['Dinuba', 36.5433, -119.3871, 2500],
    ['Fowler', 36.6305, -119.6785, 1800], ['Kingsburg', 36.5138, -119.5540, 2200], ['Visalia', 36.3302, -119.2921, 7000], ['Tulare', 36.2077, -119.3473, 5000],
    ['Hanford', 36.3275, -119.6457, 5000], ['Exeter', 36.2961, -119.1421, 2000], ['Mendota', 36.7536, -120.3816, 2000], ['Orange Cove', 36.6244, -119.3137, 1500],
    ['Porterville', 36.0652, -119.0168, 5000], ['Lemoore', 36.3008, -119.7829, 3500], ['Chowchilla', 37.1230, -120.2602, 3000], ['Firebaugh', 36.8588, -120.4560, 2000],
    ['Fresno', 36.7900, -119.7900, 10000],
  ];
  function homeArea(r) {
    if (!r || !r.home_based) return null;
    const hay = plain([r.neighborhood, r.address].filter(Boolean).join(' '));
    // The first place named wins ("River Park, Fresno" -> River Park, "Fresno & Clovis" -> Fresno); longer names win ties
    let hit = null, at = Infinity;
    AREAS.forEach((a) => { const i = hay.indexOf(plain(a[0])); if (i >= 0 && (i < at || (i === at && a[0].length > hit[0].length))) { hit = a; at = i; } });
    if (hit) return { label: hit[0], lat: hit[1], lng: hit[2], radius: hit[3] };
    // Only a rough spot was saved: round it to about 2 km so it can't point at a house
    if (r.latitude && r.longitude) return { label: r.neighborhood || 'Nearby', lat: Math.round(r.latitude * 50) / 50, lng: Math.round(r.longitude * 50) / 50, radius: 2000 };
    return null;
  }
  // How to order from a home kitchen: phone first, then their social page
  function contactLinks(r) {
    const out = [];
    const digits = String((r && r.phone) || '').replace(/\D/g, '');
    if (digits.length >= 10) { out.push({ label: 'Text', url: 'sms:+1' + digits.slice(-10) }); out.push({ label: 'Call', url: 'tel:+1' + digits.slice(-10) }); }
    const h = (v) => String(v || '').trim().replace(/^@/, '').replace(/[^\w.]/g, '');
    if (r && r.tiktok && h(r.tiktok)) out.push({ label: 'TikTok', url: 'https://www.tiktok.com/@' + h(r.tiktok) });
    if (r && r.instagram && h(r.instagram)) out.push({ label: 'Instagram', url: 'https://www.instagram.com/' + h(r.instagram) });
    return out;
  }

  // Returns { state: 'open'|'closed'|'unknown', label, todayText }
  function status(r, hoursRows) {
    const { day, minutes } = nowLocal();
    const rows = (hoursRows || []).filter((h) => h.restaurant_id === r.id);
    const today = rows.find((h) => h.day_of_week === day);
    let todayText = '';
    if (today) todayText = today.is_closed ? 'Closed today' : `${fmtTime(today.open_time)} – ${fmtTime(today.close_time)}`;

    if (r.open_override === 'closed' && future(r.open_override_until)) return { state: 'closed', label: 'Closed now', todayText };
    if (r.open_override === 'open' && future(r.open_override_until)) {
      const until = new Date(r.open_override_until).toLocaleTimeString('en-US', { timeZone: TZ, hour: 'numeric', minute: '2-digit' });
      return { state: 'open', label: `Open now · until ${until}`, todayText };
    }
    const live = liveSpot(r);
    if (live) {
      const until = new Date(live.until).toLocaleTimeString('en-US', { timeZone: TZ, hour: 'numeric', minute: '2-digit' });
      return { state: 'open', label: live.scheduled ? `At ${live.note} · until ${until}` : `Here now · until ${until}`, todayText };
    }
    if (closedOn(r, todayISO())) return { state: 'closed', label: 'Closed today', todayText: 'Closed today' };
    const nx = nextStop(r);
    if (nx) return { state: 'closed', label: `Next: ${fmtTime(nx.start_time)} at ${nx.label}`, todayText };
    if (stopsToday(r).length) return { state: 'closed', label: 'Done for today', todayText };
    if (r && r.home_based && !rows.length) return { state: 'unknown', label: r.vendor_type === 'delivery' || r.delivers ? 'Home kitchen · order ahead, delivers' : 'Home kitchen · order ahead', todayText, home: true };
    if (!rows.length) return { state: 'unknown', label: 'Hours not posted', todayText };
    if (!today || today.is_closed) return { state: 'closed', label: 'Closed today', todayText };
    const o = toMin(today.open_time), c = toMin(today.close_time);
    if (o == null || c == null) return { state: 'unknown', label: 'Hours not posted', todayText };
    const open = c > o ? minutes >= o && minutes < c : minutes >= o || minutes < c; // handles past-midnight
    if (open) return { state: 'open', label: `Open now · until ${fmtTime(today.close_time)}`, todayText };
    if (minutes < o) return { state: 'closed', label: `Opens at ${fmtTime(today.open_time)}`, todayText };
    return { state: 'closed', label: 'Closed for today', todayText };
  }

  // About to change: { kind: 'opening', at: '5pm' } within 2 hours, or { kind: 'closing', mins } within 45 minutes
  function soon(r, hoursRows, st) {
    st = st || status(r, hoursRows);
    const m = nowLocal().minutes;
    const minsTo = (ts) => (new Date(ts).getTime() - Date.now()) / 60000;
    if (st.state === 'open') {
      let left = null;
      if (r.open_override === 'open' && future(r.open_override_until)) left = minsTo(r.open_override_until);
      else {
        const live = liveSpot(r);
        if (live) left = minsTo(live.until);
        else {
          const today = (hoursRows || []).find((h) => h.restaurant_id === r.id && h.day_of_week === nowLocal().day);
          const c = today && toMin(today.close_time);
          if (c != null) left = (c - m + 1440) % 1440;
        }
      }
      return left != null && left > 0 && left <= 45 ? { kind: 'closing', mins: Math.round(left) } : null;
    }
    if (st.state !== 'closed') return null;
    if ((r.open_override === 'closed' && future(r.open_override_until)) || closedOn(r, todayISO())) return null;
    const nx = nextStop(r);
    if (nx) { const d = toMin(nx.start_time) - m; return d > 0 && d <= 120 ? { kind: 'opening', at: fmtTime(nx.start_time) } : null; }
    if (stopsToday(r).length || r.home_based) return null;
    const today = (hoursRows || []).find((h) => h.restaurant_id === r.id && h.day_of_week === nowLocal().day);
    if (!today || today.is_closed) return null;
    const o = toMin(today.open_time); if (o == null) return null;
    const d = o - m;
    return d > 0 && d <= 120 ? { kind: 'opening', at: fmtTime(today.open_time) } : null;
  }

  // Lowercase and drop accents, so a search for "cafe" or "café" finds the same truck
  function plain(v) { return String(v || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }

  // Ordering / delivery links. Only links 559eats has checked are shown.
  const ORDER = { doordash: { l: 'DoorDash', i: '', d: 1 }, ubereats: { l: 'Uber Eats', i: '', d: 1 }, grubhub: { l: 'Grubhub', i: '', d: 1 }, online: { l: 'Order online', i: '', d: 0 } };
  function orderInfo(r) {
    const links = ((r && r.order_links) || []).filter((x) => x && x.status === 'verified' && ORDER[x.type] && safeUrl(x.url))
      .map((x) => ({ url: x.url, type: x.type, label: ORDER[x.type].l, icon: ORDER[x.type].i, delivery: !!ORDER[x.type].d }));
    return { links, delivers: links.some((x) => x.delivery), orderAhead: links.length > 0 };
  }

  // Delivery-only businesses: the area they deliver to (polygon), never their kitchen address
  function deliveryArea(r) { const a = r && r.vendor_type === 'delivery' && r.delivery_area; return a && Array.isArray(a.polygon) && a.polygon.length >= 3 ? a : null; }
  function inArea(area, p) {
    if (!area || !p) return false; const poly = area.polygon; let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [yi, xi] = poly[i], [yj, xj] = poly[j]; if ((yi > p[0]) !== (yj > p[0]) && p[1] < ((xj - xi) * (p[0] - yi)) / (yj - yi) + xi) inside = !inside; }
    return inside;
  }

  // Placeholder icon when a truck has no photo (no emojis on the site)
  function cuisineIcon() { return vendorIcon('truck', '1em'); }

  // Vendor shapes for map pins: truck, trailer, stand (canopy), cart (elotero / raspado)
  const VENDOR_TYPES = { truck: 'Food truck', trailer: 'Trailer', cart: 'Cart', bike: 'Bike cart', stand: 'Canopy / stand', popup: 'Pop-up', delivery: 'Delivery only' };
  const D = '#2d1a14', O = '#E8512A', W = '#ffffff';
  const VSVG = {
    truck: `<path d="M3 9.5h12.5v8.5H3z" fill="${D}"/><path d="M15.5 11.5h3.2l2.3 3v3.5h-5.5z" fill="${D}"/><path d="M16.6 12.4h1.8l1.4 2h-3.2z" fill="${W}"/><path d="M4.6 11.2h7.6v3.4H4.6z" fill="${W}"/><path d="M3.6 10.2h9.2l-.9 1.4H4.5z" fill="${O}"/><circle cx="6.5" cy="18.4" r="1.9" fill="${D}" stroke="${W}" stroke-width="1"/><circle cx="17.3" cy="18.4" r="1.9" fill="${D}" stroke="${W}" stroke-width="1"/>`,
    trailer: `<path d="M4 8.5h12a3 3 0 0 1 3 3v6H4z" fill="${D}"/><path d="M19 15.7h3" stroke="${D}" stroke-width="1.6" stroke-linecap="round"/><path d="M6 10.6h8v3.6H6z" fill="${W}"/><path d="M5.2 9.5h9.6l-1 1.4H6.2z" fill="${O}"/><circle cx="11" cy="18.3" r="2" fill="${D}" stroke="${W}" stroke-width="1"/>`,
    stand: `<path d="M2.5 9.2 12 4.5l9.5 4.7z" fill="${O}"/><path d="M2.5 9.2h19v1.4c-1.6 1.3-3.2 1.3-4.75 0-1.6 1.3-3.2 1.3-4.75 0-1.6 1.3-3.2 1.3-4.75 0-1.6 1.3-3.2 1.3-4.75 0z" fill="${D}"/><path d="M4.3 11v8.3M19.7 11v8.3" stroke="${D}" stroke-width="1.5"/><path d="M6.5 14.6h11v2.2h-11z" fill="${D}"/>`,
    cart: `<path d="M12 3.6c-4.2 0-7 2.1-7.6 4.6h15.2C19 5.7 16.2 3.6 12 3.6z" fill="${O}"/><path d="M12 8.2v4" stroke="${D}" stroke-width="1.4"/><path d="M5.5 12.2h12v5H5.5z" fill="${D}"/><path d="M7 13.5h9v1.4H7z" fill="${W}"/><path d="M17.5 13.2l2.8-1.4" stroke="${D}" stroke-width="1.6" stroke-linecap="round"/><circle cx="8.2" cy="18.6" r="1.8" fill="${D}" stroke="${W}" stroke-width="1"/><circle cx="15" cy="18.6" r="1.8" fill="${D}" stroke="${W}" stroke-width="1"/>`,
    bike: `<path d="M9 9.5h8v5H9z" fill="${D}"/><path d="M10.2 10.7h5.6v1.4h-5.6z" fill="${W}"/><path d="M9 8.6h8v1.1H9z" fill="${O}"/><path d="M17 14.5l2.6-4.2M19.6 10.3h-2.2" stroke="${D}" stroke-width="1.5" stroke-linecap="round"/><circle cx="7" cy="17.8" r="2.4" fill="none" stroke="${D}" stroke-width="1.6"/><circle cx="19.3" cy="17.8" r="2.4" fill="none" stroke="${D}" stroke-width="1.6"/><path d="M7 17.8 9.6 14.5M17.2 14.5l2.1 3.3" stroke="${D}" stroke-width="1.5"/>`,
    delivery: `<path d="M6 15.5h9l2.5-5H20" stroke="${D}" stroke-width="1.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M4 9.5h6v5H4z" fill="${O}"/><circle cx="6.5" cy="17.5" r="2.2" fill="none" stroke="${D}" stroke-width="1.6"/><circle cx="18" cy="17.5" r="2.2" fill="none" stroke="${D}" stroke-width="1.6"/><path d="M14 8h3" stroke="${D}" stroke-width="1.6" stroke-linecap="round"/>`,
    popup: `<path d="M5 4.5v15" stroke="${D}" stroke-width="1.5" stroke-linecap="round"/><path d="M5.6 4.8h7.6l-2 2.3 2 2.3H5.6z" fill="${O}"/><path d="M8 12.5h13v2H8z" fill="${D}"/><path d="M9.5 14.5v5M19.5 14.5v5" stroke="${D}" stroke-width="1.5" stroke-linecap="round"/><circle cx="12" cy="11.2" r="1.3" fill="${D}"/><circle cx="16.5" cy="11.2" r="1.3" fill="${D}"/>`,
  };
  const vendorType = (r) => (r && VSVG[r.vendor_type]) ? r.vendor_type : 'truck';
  function vendorIcon(type, size) {
    const t = VSVG[type] ? type : 'truck';
    return `<svg viewBox="0 0 24 24" width="${size || 24}" height="${size || 24}" aria-hidden="true" focusable="false">${VSVG[t]}</svg>`;
  }

  function directionsLinks(lat, lng, label) {
    const q = `${lat},${lng}`;
    return {
      google: `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(q)}`,
      apple: `https://maps.apple.com/?daddr=${encodeURIComponent(q)}&q=${encodeURIComponent(label || '')}`,
    };
  }

  function distanceMiles(a, b) {
    const R = 3958.8, rad = Math.PI / 180;
    const dLat = (b[0] - a[0]) * rad, dLng = (b[1] - a[1]) * rad;
    const x = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(x));
  }

  // Favorites live in the browser (no account needed)
  const FAV = '559eats-favorites';
  const favs = () => { try { return new Set(JSON.parse(localStorage.getItem(FAV) || '[]')); } catch { return new Set(); } };
  function toggleFav(id) {
    const f = favs(); f.has(id) ? f.delete(id) : f.add(id);
    try { localStorage.setItem(FAV, JSON.stringify([...f])); } catch {}
    return f.has(id);
  }

  async function share(title, url) {
    try {
      if (navigator.share) { await navigator.share({ title, url }); return 'shared'; }
      await navigator.clipboard.writeText(url); return 'copied';
    } catch { return 'failed'; }
  }

  function safeUrl(u) {
    if (!u) return '';
    const s = String(u).trim();
    if (/^https?:\/\//i.test(s)) return s;
    if (/^[\w.-]+\.[a-z]{2,}/i.test(s)) return 'https://' + s;
    return '';
  }
  function instagramUrl(h) {
    if (!h) return '';
    const s = String(h).trim();
    if (/^https?:\/\//i.test(s)) return s;
    return 'https://instagram.com/' + s.replace(/^@/, '').replace(/[^\w.]/g, '');
  }

  // Paid sponsor tier: 0 none, 1 Spotlight, 2 Featured, 3 Premium (only while the paid period is active)
  const TIERS = ['', 'Spotlight', 'Featured', 'Premium'];
  const tier = (r) => (r && r.is_featured && (!r.sponsored_until || future(r.sponsored_until))) ? (Number(r.sponsor_tier) || 2) : 0;
  const featured = (r) => tier(r) > 0;
  // Count a visit to a truck (page or map popup), once per truck per browser per day.
  // Skips your own visits on any browser where you've opened the admin page, and automated browsers.
  function trackView(id, src) {
    try {
      if (!id || navigator.webdriver || localStorage.getItem('559eats_staff') === '1') return;
      const day = new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date());
      const k = '559eats_v_' + (src || 'page') + '_' + id;
      if (localStorage.getItem(k) === day) return;
      localStorage.setItem(k, day);
      const KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6IndscHVndGVveWNvdXZ2bmhhbW5tIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzU4MzY3MjksImV4cCI6MjA5MTQxMjcyOX0.RndK-tL1KG7Yg23JxtMqRlv5rECd6ppJubwNwoM2d5g';
      fetch('https://wlpugteoycouvvnhamnm.supabase.co/rest/v1/rpc/bump_truck_view', {
        method: 'POST', keepalive: true,
        headers: { apikey: KEY, Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ rid: id, src: ['map', 'directions', 'call'].includes(src) ? src : 'page' }),
      }).catch(() => {});
    } catch (e) {}
  }
  // Photo at the size it is shown. Our own photos have 160/320/640 copies (scripts/photo-sizes.py); anything else loads as is.
  function photoImg(url, size) {
    const m = /\/img\/trucks\/([\w-]+)\.jpg$/.exec(url), s = m && '/img/trucks/s/' + m[1];
    return `<img class="ph-img" src="${esc(url)}" ${m ? `srcset="${s}-160.webp 160w, ${s}-320.webp 320w, ${s}-640.webp 640w, ${esc(url)} 900w" sizes="${size}px" onerror="this.onerror=null;this.removeAttribute('srcset')"` : ''} alt="" loading="lazy" decoding="async">`;
  }

  window.Truck = { photoImg, holidayNote, daysOff, tier, TIERS, featured, DAYS, esc, nowLocal, fmtTime, liveSpot, position, status, soon, stopsToday, extraSpots, currentStop, nextStop, upcomingStops, laAt, todayISO, plain, sameTimeSpots, orderInfo, deliveryArea, inArea, homeArea, contactLinks, cuisineIcon, vendorIcon, vendorType, VENDOR_TYPES, directionsLinks, distanceMiles, favs, toggleFav, share, safeUrl, instagramUrl, future, trackView };
})();

// Circular badge "logo" for vendors without a photo. Same name -> same badge every time.
(function () {
  const PAL = [
    ['#E8512A', '#7a2410'], ['#1f7a5a', '#0d3b2b'], ['#2f5d9e', '#152c4f'], ['#b23a48', '#5a1621'],
    ['#d99a1e', '#6b4a08'], ['#6a3d9a', '#341c4f'], ['#0f7c8c', '#063c44'], ['#8a5a2b', '#43290f'],
    ['#c2410c', '#5c1d04'], ['#3f6212', '#1e300a'], ['#be185d', '#5a0b2c'], ['#334155', '#111827'],
  ];
  const STOP = new Set(['el', 'la', 'los', 'las', 'the', 'de', 'del', 'y', 'and', '&', 'n', 'food', 'truck', 'trucks', 'taco', 'tacos', 'taqueria', 'mexican', 'kitchen', 'cafe', 'co', 'llc', 'inc', '559', 'mi', 'su', 'a', 'of', 'en']);
  function hash(s) { let h = 2166136261; for (const c of String(s)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
  function clean(name) {
    return String(name || '').replace(/^(taco truck|food truck|truck)\s*:\s*/i, '').replace(/\s+(food truck|taco truck)$/i, '').replace(/[^\p{L}\p{N}'&!.\s-]/gu, '').replace(/\s+/g, ' ').trim();
  }
  function initials(name) {
    const words = clean(name).split(/[\s-]+/).map((w) => w.replace(/[^\p{L}\p{N}]/gu, '')).filter(Boolean);
    let key = words.filter((w) => !STOP.has(w.toLowerCase()));
    if (!key.length) key = words;
    if (!key.length) return '★';
    if (key.length === 1) { const w = key[0]; return (w.match(/^\d+$/) ? w.slice(0, 3) : w[0]).toUpperCase(); }
    return (key[0][0] + key[1][0]).toUpperCase();
  }
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  function badge(r, size) {
    size = size || 48;
    const name = (r && r.name) || '';
    const h = hash(name.toLowerCase());
    const [c1, c2] = PAL[h % PAL.length];
    const ini = initials(name);
    const fs = ini.length === 1 ? 46 : ini.length === 2 ? 38 : 30;
    const uid = 'b' + h.toString(36) + size;
    if (size < 64) {
      return `<svg class="vbadge" viewBox="0 0 100 100" width="${size}" height="${size}" role="img" aria-label="${esc(name)}"><circle cx="50" cy="50" r="49" fill="${c1}"/><circle cx="50" cy="50" r="41" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="2.5"/><text x="50" y="50" dy=".35em" text-anchor="middle" font-family="'Playfair Display',Georgia,serif" font-weight="800" font-size="${fs}" fill="#fff">${esc(ini)}</text></svg>`;
    }
    let ring = clean(name).toUpperCase();
    if (ring.length > 30) ring = ring.slice(0, 29).trim() + '…';
    const fsRing = Math.max(6.4, Math.min(11, 150 / (ring.length * 0.92)));
    const ls = fsRing > 9 ? 1.6 : 0.8;
    const bottom = r && r.vendor_type === 'delivery' ? 'DELIVERY ONLY' : r && r.home_based ? '★ FROM HOME ★' : '★ 559 ★';
    const bfs = bottom.length > 8 ? 5.6 : 7.6;
    return `<svg class="vbadge" viewBox="0 0 100 100" width="${size}" height="${size}" role="img" aria-label="${esc(name)}">
<defs><path id="${uid}t" d="M17.96,68.5 A37,37 0 1,1 82.04,68.5"/><path id="${uid}b" d="${bottom.length > 8 ? 'M21.33,70.08 A35,35 0 0,0 78.67,70.08' : 'M24.3,73.7 A35,35 0 0,0 75.7,73.7'}"/></defs>
<circle cx="50" cy="50" r="49.5" fill="${c2}"/><circle cx="50" cy="50" r="46" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width=".8"/>
<circle cx="50" cy="50" r="29" fill="${c1}"/><circle cx="50" cy="50" r="29" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="1.2"/>
<text font-family="Inter,Arial,sans-serif" font-weight="700" font-size="${fsRing.toFixed(2)}" letter-spacing="${ls}" fill="#fff"><textPath href="#${uid}t" startOffset="50%" text-anchor="middle">${esc(ring)}</textPath></text>
<text font-family="Inter,Arial,sans-serif" font-weight="600" font-size="${bfs}" letter-spacing="${bottom.length > 8 ? 0.9 : 1.6}" fill="#fff" fill-opacity=".85"><textPath href="#${uid}b" startOffset="50%" text-anchor="middle" dominant-baseline="hanging">${bottom}</textPath></text>
<text x="50" y="50" dy=".35em" text-anchor="middle" font-family="'Playfair Display',Georgia,serif" font-weight="800" font-size="${(fs * 0.62).toFixed(1)}" fill="#fff">${esc(ini)}</text></svg>`;
  }

  // Decorative backdrop behind the badge (map popup + truck page). Colors follow the badge.
  // Three looks picked by name: striped awning, papel picado, or string lights.
  function scene(r, kind) {
    const big = kind === 'hero';
    const name = (r && r.name) || '';
    const h = hash(name.toLowerCase());
    const [c1, c2] = PAL[h % PAL.length];
    const look = (h >>> 5) % 3;
    const W = big ? 1200 : 560, H = big ? 340 : 260, uid = 's' + h.toString(36) + (kind || '');
    const cream = '#fbf3e8', warm = '#ffd27a';
    let deco = '';
    if (look === 0) { // striped awning with scalloped edge
      const n = Math.round(W / 52), sw = W / n;
      for (let i = 0; i < n; i++) deco += `<rect x="${(i * sw).toFixed(1)}" y="0" width="${(sw + .5).toFixed(1)}" height="46" fill="${i % 2 ? cream : c1}"/>`;
      let sc = `M0,46`; for (let i = 0; i < n; i++) sc += ` q${(sw / 2).toFixed(1)},26 ${sw.toFixed(1)},0`;
      deco += `<path d="${sc} V40 H0Z" fill="${c1}"/>`;
      for (let i = 0; i < n; i++) deco += `<path d="M${(i * sw).toFixed(1)},46 q${(sw / 2).toFixed(1)},26 ${sw.toFixed(1)},0Z" fill="${i % 2 ? cream : c1}"/>`;
      deco += `<rect x="0" y="0" width="${W}" height="8" fill="${c2}" opacity=".5"/>`;
    } else if (look === 1) { // papel picado banner
      const n = Math.round(W / 66), fw = W / n;
      deco += `<path d="M0,14 Q${W / 2},34 ${W},14" stroke="${cream}" stroke-opacity=".7" stroke-width="1.5" fill="none"/>`;
      const cols = [c1, cream, warm, '#f472b6', '#38bdf8'];
      for (let i = 0; i < n; i++) {
        const x = i * fw + 6, sag = 14 + 20 * Math.sin(Math.PI * (i + .5) / n), w = fw - 12, hh = 52, col = cols[(i + h) % cols.length];
        deco += `<g transform="translate(${x.toFixed(1)},${sag.toFixed(1)})" opacity=".92"><path d="M0,0H${w.toFixed(1)}V${hh - 8}l-${(w / 6).toFixed(1)},8l-${(w / 6).toFixed(1)},-8l-${(w / 6).toFixed(1)},8l-${(w / 6).toFixed(1)},-8l-${(w / 6).toFixed(1)},8l-${(w / 6).toFixed(1)},-8Z" fill="${col}"/>`
          + `<circle cx="${(w / 2).toFixed(1)}" cy="20" r="7" fill="${c2}" opacity=".55"/><path d="M${(w / 2 - 12).toFixed(1)},34h24M${(w / 2 - 8).toFixed(1)},10h16" stroke="${c2}" stroke-opacity=".45" stroke-width="3" stroke-linecap="round"/></g>`;
      }
    } else { // string lights
      for (let row = 0; row < 2; row++) {
        const y0 = 10 + row * 34, sag = 30 - row * 6;
        deco += `<path d="M-10,${y0} Q${W / 2},${y0 + sag * 2} ${W + 10},${y0}" stroke="#1a1310" stroke-opacity=".55" stroke-width="1.6" fill="none"/>`;
        const nb = Math.round(W / 44);
        for (let i = 1; i < nb; i++) {
          const t = i / nb, x = -10 + (W + 20) * t, y = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * (y0 + sag * 2) + t * t * y0;
          const col = [warm, '#ff9a8a', '#a7f3d0', '#fde68a'][(i + row + h) % 4];
          deco += `<circle cx="${x.toFixed(1)}" cy="${(y + 7).toFixed(1)}" r="9" fill="${col}" opacity=".25"/><circle cx="${x.toFixed(1)}" cy="${(y + 7).toFixed(1)}" r="4" fill="${col}"/>`;
        }
      }
    }
    // soft dots / sparkles in the sky, seeded by name
    let dots = ''; let sd = h;
    for (let i = 0; i < (big ? 60 : 26); i++) { sd = (Math.imul(sd, 1103515245) + 12345) >>> 0; const x = sd % W; sd = (Math.imul(sd, 1103515245) + 12345) >>> 0; const y = 70 + sd % (H - 90); dots += `<circle cx="${x}" cy="${y}" r="${1 + (sd % 3)}" fill="#fff" opacity="${(.08 + (sd % 7) / 50).toFixed(2)}"/>`; }
    return `<svg class="vscene" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs>`
      + `<linearGradient id="${uid}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c2}"/><stop offset="1" stop-color="${c1}"/></linearGradient>`
      + `<radialGradient id="${uid}r" cx=".5" cy=".58" r=".45"><stop offset="0" stop-color="#fff" stop-opacity=".28"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>`
      + `<pattern id="${uid}p" width="22" height="22" patternUnits="userSpaceOnUse"><circle cx="11" cy="11" r="1.4" fill="#fff" opacity=".09"/></pattern></defs>`
      + `<rect width="${W}" height="${H}" fill="url(#${uid}g)"/><rect width="${W}" height="${H}" fill="url(#${uid}p)"/>${dots}<rect width="${W}" height="${H}" fill="url(#${uid}r)"/>${deco}</svg>`;
  }
  window.Truck.badge = badge;
  window.Truck.scene = scene;
  window.Truck.initials = initials;
})();
