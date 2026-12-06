// Shared admin menu for every /admin/* page: dark brand bar, the main sections up front, the rest under "More".
(function () {
  const I = {
    pulse: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
    chart: '<path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 5-6"/>',
    truck: '<path d="M1 4h14v12H1zM15 9h4l3 3v4h-7z"/><circle cx="5.5" cy="18.5" r="2"/><circle cx="18.5" cy="18.5" r="2"/>',
    inbox: '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.5 5h13L22 12v6a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-6z"/>',
    store: '<path d="M3 9l1.5-5h15L21 9"/><path d="M4 9v11h16V9"/><path d="M3 9h18"/><path d="M9 20v-6h6v6"/>',
    phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/>',
    hand: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
    msg: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
    mega: '<path d="M3 11v2a1 1 0 0 0 1 1h3l5 4V6L7 10H4a1 1 0 0 0-1 1z"/><path d="M16 9a3 3 0 0 1 0 6M19 6a7 7 0 0 1 0 12"/>',
    tag: '<path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
    mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 6-10 7L2 6"/>',
    cal: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
    star: '<path d="M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/>',
    eye: '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
    trend: '<path d="M23 6l-9.5 9.5-5-5L1 18"/><path d="M17 6h6v6"/>',
    more: '<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>',
  };
  const svg = (k) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${I[k]}</svg>`;
  const MAIN = [
    ['pulse', 'Live', '/admin/activity'],
    ['chart', 'Dashboard', '/admin#business'],
    ['truck', 'Trucks', '/admin/crm'],
    ['inbox', 'Inbox', '/admin#inbox'],
    ['phone', 'Call list', '/admin/calls.html'],
    ['hand', 'Met a truck', '/admin/met'],
  ];
  const MORE = [
    ['store', 'Listings', '/admin#listings'],
    ['msg', 'Vendors & outreach', '/admin/outreach.html'],
    ['mega', 'Social pitch', '/admin/pitch'],
    ['tag', 'Claims', '/admin#claims'],
    ['mail', 'Catering', '/admin#catering'],
    ['cal', 'Reservations', '/admin#bookings'],
    ['star', 'Events', '/admin#events'],
    ['eye', 'Vendor demo', '/admin/demo'],
    ['plus', 'Add listings', '/add-restaurants.html'],
    ['search', 'Find on Google', '/google-trucks.html'],
    ['trend', 'Analytics', '/analytics.html'],
  ];
  const here = location.pathname.replace(/\.html$/, '').replace(/\/$/, '');
  const isOn = (h) => { const p = h.split('#')[0].replace(/\.html$/, ''); return p !== '/admin' && p === here; };
  const link = ([k, t, h]) => `<a href="${h}"${isOn(h) ? ' class="on" aria-current="page"' : ''}>${svg(k)}<span>${t}</span></a>`;
  const css = `
    #admin-nav { position: sticky; top: 0; z-index: 60; background: #2d1a14; color: #fff3e8; font-family: 'DM Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; box-shadow: 0 2px 12px rgba(0,0,0,.12); }
    #admin-nav .an-row { display: flex; align-items: center; gap: 4px; padding: 8px 12px; }
    #admin-nav .an-links { display: flex; align-items: center; gap: 4px; flex: 1; min-width: 0; overflow-x: auto; scrollbar-width: none; -webkit-mask-image: linear-gradient(90deg, #000 88%, transparent); mask-image: linear-gradient(90deg, #000 88%, transparent); }
    #admin-nav .an-links::-webkit-scrollbar { display: none; }
    #admin-nav #an-more-btn { flex: 0 0 auto; }
    #admin-nav #an-more-btn.cur { background: #fff3e8 !important; color: #2d1a14; }
    #admin-nav #an-more-btn span { max-width: 130px; overflow: hidden; text-overflow: ellipsis; }
    #admin-nav button, #admin-nav a { width: auto !important; margin: 0 !important; box-shadow: none !important; }
    #admin-nav button:hover { background: rgba(255,243,232,.08) !important; }
    #admin-nav .an-brand { display: inline-flex; align-items: center; gap: 8px; margin-right: 10px; text-decoration: none; color: #fff3e8; font-weight: 800; font-size: 15px; white-space: nowrap; }
    #admin-nav .an-brand b { font-size: 10px; font-weight: 700; letter-spacing: .04em; background: rgba(255,243,232,.14); padding: 2px 7px; border-radius: 999px; }
    #admin-nav a:not(.an-brand), #admin-nav button { display: inline-flex; align-items: center; gap: 6px; padding: 7px 11px; border-radius: 9px; border: 0; background: transparent; color: rgba(255,243,232,.72); font: 600 13px/1.2 inherit; font-family: inherit; text-decoration: none; white-space: nowrap; cursor: pointer; }
    #admin-nav a:not(.an-brand):hover, #admin-nav button:hover { color: #fff3e8; background: rgba(255,243,232,.08); }
    #admin-nav a.on { background: #fff3e8; color: #2d1a14; }
    #admin-nav svg { width: 15px; height: 15px; flex: 0 0 auto; }
    #admin-nav .an-more { display: none; flex-wrap: wrap; gap: 4px; padding: 0 12px 10px; }
    #admin-nav.open .an-more { display: flex; }
    #admin-nav.open #an-more-btn { background: rgba(255,243,232,.12); color: #fff3e8; }
    /* Calmer page chrome on the admin tool pages */
    body h1 { color: #2d1a14 !important; letter-spacing: -.01em; }`;
  function mount() {
    if (document.getElementById('admin-nav')) return;
    const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
    const moreOn = MORE.some(([, , h]) => isOn(h));
    const nav = document.createElement('nav'); nav.id = 'admin-nav'; nav.setAttribute('aria-label', 'Admin sections');
    nav.innerHTML = `<div class="an-row"><a class="an-brand" href="/admin">559eats <b>Admin</b></a><div class="an-links">${MAIN.map(link).join('')}</div><button id="an-more-btn" type="button" aria-expanded="false"${moreOn ? ' class="cur"' : ''}>${moreOn ? svg(MORE.find(([, , h]) => isOn(h))[0]) : svg('more')}<span>${moreOn ? MORE.find(([, , h]) => isOn(h))[1] : 'More'}</span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="width:12px;height:12px"><path d="m6 9 6 6 6-6"/></svg></button></div><div class="an-more">${MORE.map(link).join('')}</div>`;
    document.body.insertBefore(nav, document.body.firstChild);
    document.getElementById('an-more-btn').onclick = () => { const o = nav.classList.toggle('open'); document.getElementById('an-more-btn').setAttribute('aria-expanded', o); };
  }
  if (document.body) mount(); else document.addEventListener('DOMContentLoaded', mount);
})();
