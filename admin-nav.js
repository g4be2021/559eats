// Shared admin menu for every /admin/* page. Wraps onto extra lines instead of scrolling.
(function () {
  const LINKS = [
    ['🟢', 'Live activity', '/admin/activity'],
    ['📊', 'Dashboard', '/admin#business'],
    ['🚚', 'Trucks', '/admin/crm'],
    ['📥', 'Inbox', '/admin#inbox'],
    ['🏪', 'Listings', '/admin#listings'],
    ['📞', 'Call list', '/admin/calls.html'],
    ['🤝', 'Met a truck', '/admin/met'],
    ['💬', 'Vendors & outreach', '/admin/outreach.html'],
    ['📣', 'Social pitch', '/admin/pitch'],
    ['🏷️', 'Claims', '/admin#claims'],
    ['🍽️', 'Catering', '/admin#catering'],
    ['📅', 'Reservations', '/admin#bookings'],
    ['🎪', 'Events', '/admin#events'],
    ['👀', 'Vendor demo', '/dashboard?demo=1'],
    ['➕', 'Add listings', '/add-restaurants.html'],
    ['🔎', 'Find on Google', '/google-trucks.html'],
    ['📈', 'Analytics', '/analytics.html'],
  ];
  const here = location.pathname.replace(/\.html$/, '').replace(/\/$/, '');
  const css = `
    #admin-nav { display:flex; flex-wrap:wrap; gap:6px; padding:8px 10px; background:#fff; border-bottom:1px solid #ece8e3; font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif; position:relative; z-index:30; }
    #admin-nav a { display:inline-block; padding:6px 11px; border-radius:99px; border:1px solid #e5e1dc; background:#fff; color:#444; font-size:13px; font-weight:600; text-decoration:none; white-space:nowrap; line-height:1.2; }
    #admin-nav a:hover { border-color:#c0392b; color:#c0392b; }
    #admin-nav a.on { background:#c0392b; border-color:#c0392b; color:#fff; }`;
  function mount() {
    if (document.getElementById('admin-nav')) return;
    const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
    const nav = document.createElement('nav'); nav.id = 'admin-nav'; nav.setAttribute('aria-label', 'Admin sections');
    nav.innerHTML = LINKS.map(([i, t, h]) => {
      const p = h.split('#')[0].replace(/\.html$/, '');
      const on = p !== '/admin' && p === here;
      return `<a href="${h}"${on ? ' class="on" aria-current="page"' : ''}>${i} ${t}</a>`;
    }).join('');
    document.body.insertBefore(nav, document.body.firstChild);
  }
  if (document.body) mount(); else document.addEventListener('DOMContentLoaded', mount);
})();
