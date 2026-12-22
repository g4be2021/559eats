// 559eats yellow theme.
// 1. Sets the color theme before the page paints: yellow and white in daylight, dark after sunset in Fresno.
// 2. Counts taps on Directions, Call and Text so we can see if people actually go to the trucks.
(function () {
  function sunTimes(d) {
    var rad = Math.PI / 180, lat = 36.75, lng = -119.77;
    var day = Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 864e5);
    var g = 2 * Math.PI / 365 * (day - 1);
    var eq = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
    var dec = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g);
    var ha = Math.acos(Math.cos(90.833 * rad) / (Math.cos(lat * rad) * Math.cos(dec)) - Math.tan(lat * rad) * Math.tan(dec)) / rad;
    var noon = 720 - 4 * lng - eq;
    var base = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
    return { rise: base + (noon - 4 * ha) * 6e4, set: base + (noon + 4 * ha) * 6e4 };
  }
  function isNight() {
    try {
      var now = new Date();
      var f = new Date(now.toLocaleString('en-US', { timeZone: 'America/Los_Angeles' }));
      var s = sunTimes(f), t = now.getTime();
      return t < s.rise || t > s.set;
    } catch (e) { return false; }
  }
  var pref = null;
  try { pref = new URLSearchParams(location.search).get('theme') || localStorage.getItem('559eats_theme'); } catch (e) {}
  var night = pref === 'night' ? true : pref === 'day' ? false : isNight();
  document.documentElement.setAttribute('data-theme', night ? 'night' : 'day');
  var mc = document.querySelector('meta[name="theme-color"]');
  if (!mc) { mc = document.createElement('meta'); mc.name = 'theme-color'; document.head.appendChild(mc); }
  mc.content = night ? '#171210' : '#FFC52E';

  window.VN = {
    setTheme: function (v) {
      try { if (v) localStorage.setItem('559eats_theme', v); else localStorage.removeItem('559eats_theme'); } catch (e) {}
      var t = v || (isNight() ? 'night' : 'day');
      document.documentElement.setAttribute('data-theme', t);
      mc.content = t === 'night' ? '#171210' : '#FFC52E';
    },
  };

  // Day / night switch in the top bar (follows sunset unless someone picks one)
  function addSwitch() {
    var nav = document.querySelector('body.vn nav'); if (!nav || nav.querySelector('.vn-theme-btn')) return;
    var b = document.createElement('button'); b.type = 'button'; b.className = 'vn-theme-btn'; b.setAttribute('aria-label', 'Switch light or dark look');
    b.innerHTML = '<svg class="moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/></svg><svg class="sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
    b.onclick = function () { window.VN.setTheme(document.documentElement.getAttribute('data-theme') === 'night' ? 'day' : 'night'); };
    nav.appendChild(b);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', addSwitch); else addSwitch();

  // Tap tracking: Directions and Call are counted per truck in the 559eats database
  // (once per truck per browser per day), and all three go to Vercel Web Analytics.
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a) return;
    var h = a.getAttribute('href') || '';
    var kind = /^tel:/.test(h) ? 'call' : /^sms:/.test(h) ? 'text'
      : /google\.com\/maps|maps\.google|maps\.apple\.com|^geo:/.test(h) ? 'directions' : null;
    if (!kind) return;
    var row = a.closest('.hk-row'), badge = row && row.querySelector('a[href^="/truck/"]');
    var id = window.TRUCK_ID || a.getAttribute('data-truck') || (badge && badge.getAttribute('href').slice(7)) || '';
    try { if (window.va) window.va('event', { name: kind + '_tap', truck: id, page: location.pathname }); } catch (err) {}
    try { if (id && kind !== 'text' && window.Truck) window.Truck.trackView(id, kind); } catch (err) {}
  }, true);
})();
