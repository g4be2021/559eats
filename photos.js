/* Truck photos: a swipe strip (truck page and map card) and a full-screen viewer with swipe, arrows and zoom. */
(function () {
  const esc = Truck.esc, I = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
  const PREV = I('m15 5-7 7 7 7'), NEXT = I('m9 5 7 7-7 7'), CLOSE = I('M6 6l12 12M18 6 6 18');
  const arrows = (n) => n > 1 ? `<button type="button" class="pics-btn pics-prev" aria-label="Previous photo">${PREV}</button><button type="button" class="pics-btn pics-next" aria-label="Next photo">${NEXT}</button>` : '';

  // Keeps the dots / counter and arrows in step with the row, and makes the arrows work
  function wire(box, row, onMove) {
    const n = row.children.length;
    const at = () => { let b = 0, d = 1e9; [...row.children].forEach((c, i) => { const x = Math.abs(c.offsetLeft + c.offsetWidth / 2 - row.scrollLeft - row.clientWidth / 2); if (x < d) { d = x; b = i; } }); return b; };
    const go = (i, jump) => { const c = row.children[Math.max(0, Math.min(n - 1, i))]; row.scrollTo({ left: c.offsetLeft - (row.clientWidth - c.offsetWidth) / 2, behavior: jump ? 'instant' : 'smooth' }); };
    const sync = () => {
      const i = at();
      box.querySelectorAll('.pics-dots i').forEach((d, k) => d.classList.toggle('on', k === i));
      const p = box.querySelector('.pics-prev'), q = box.querySelector('.pics-next');
      if (p) { const fits = row.scrollWidth <= row.clientWidth + 2, dots = box.querySelector('.pics-dots'); p.hidden = fits || i === 0; q.hidden = fits || i === n - 1; if (dots) dots.style.display = fits ? 'none' : ''; }
      if (onMove) onMove(i);
    };
    let raf; row.addEventListener('scroll', () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(sync); }, { passive: true });
    box.addEventListener('click', (e) => { const b = e.target.closest('.pics-btn'); if (!b) return; e.preventDefault(); e.stopPropagation(); go(at() + (b.classList.contains('pics-next') ? 1 : -1)); });
    sync();
    return { go, at, sync };
  }

  // Fill an element with a swipe strip. Tap a photo to open it full screen.
  function strip(el, urls, name, size) {
    el.innerHTML = `<div class="pics"><div class="pics-row">${urls.map((u) => Truck.photoImg(u, size)).join('')}</div>${arrows(urls.length)}${urls.length > 1 ? `<div class="pics-dots">${urls.map(() => '<i></i>').join('')}</div>` : ''}</div>`;
    const box = el.firstChild, row = box.firstChild;
    [...row.children].forEach((im, i) => {
      if (i < 2) im.loading = 'eager';
      im.alt = `${name} photo ${i + 1}`; im.tabIndex = 0; im.setAttribute('role', 'button');
      im.addEventListener('load', () => w.sync(), { once: true });
      im.onclick = (e) => { e.stopPropagation(); open(urls, i, name); };
      im.onkeydown = (e) => { if (e.key === 'Enter') open(urls, i, name); };
    });
    const w = wire(box, row);
  }

  let view = null;
  function open(urls, start, name) {
    close();
    const back = document.activeElement;
    const v = view = document.createElement('div');
    v.className = 'pics-view'; v.setAttribute('role', 'dialog'); v.setAttribute('aria-modal', 'true'); v.setAttribute('aria-label', 'Photos');
    v.innerHTML = `<div class="pics-top"><span class="pics-name" data-notr>${esc(name || '')}</span><span class="pics-count"></span><button type="button" class="pics-x" aria-label="Close">${CLOSE}</button></div>
      <div class="pics-row">${urls.map((u, i) => `<div class="pics-slide"><img src="${esc(u)}" alt="${esc(name || 'Photo')} ${i + 1}" draggable="false"></div>`).join('')}</div>${arrows(urls.length)}`;
    document.body.append(v); document.documentElement.classList.add('pics-open');
    const row = v.querySelector('.pics-row'), count = v.querySelector('.pics-count');
    let z = { s: 1, x: 0, y: 0 }, cur = start, img;
    const draw = () => { if (img) img.style.transform = z.s === 1 ? '' : `translate(${z.x}px,${z.y}px) scale(${z.s})`; v.classList.toggle('zoomed', z.s > 1); };
    const set = (s, x, y) => {
      s = Math.max(1, Math.min(4, s)); const mx = Math.max(0, (img.offsetWidth * s - innerWidth) / 2), my = Math.max(0, (img.offsetHeight * s - innerHeight) / 2);
      z = s < 1.05 ? { s: 1, x: 0, y: 0 } : { s, x: Math.max(-mx, Math.min(mx, x)), y: Math.max(-my, Math.min(my, y)) }; draw();
    };
    // Zoom so the spot under the finger stays put
    const zoomAt = (s, cx, cy) => { const ox = cx - innerWidth / 2, oy = cy - innerHeight / 2, k = Math.max(1, Math.min(4, s)) / z.s; set(s, ox - (ox - z.x) * k, oy - (oy - z.y) * k); };
    const w = wire(v, row, (i) => {
      if (img && i !== cur) { z = { s: 1, x: 0, y: 0 }; draw(); }
      cur = i; img = row.children[i].firstChild; count.textContent = urls.length > 1 ? `${i + 1} / ${urls.length}` : '';
    });
    w.go(start, true); w.sync();
    const pts = new Map(); let pinch = 0, moved = 0, tap = 0, tapT;
    row.addEventListener('pointerdown', (e) => { pts.set(e.pointerId, e); if (pts.size === 1) moved = 0; pinch = 0; if (z.s > 1) try { row.setPointerCapture(e.pointerId); } catch (_) {} });
    row.addEventListener('pointermove', (e) => {
      const p = pts.get(e.pointerId); if (!p) return;
      moved += Math.abs(e.clientX - p.clientX) + Math.abs(e.clientY - p.clientY); pts.set(e.pointerId, e);
      if (pts.size === 2) {
        const [a, b] = [...pts.values()], d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
        if (pinch) zoomAt(z.s * d / pinch, (a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2); pinch = d;
      } else if (z.s > 1) set(z.s, z.x + e.clientX - p.clientX, z.y + e.clientY - p.clientY);
    });
    const up = (e) => {
      if (!pts.delete(e.pointerId) || e.type !== 'pointerup') { pinch = 0; return; }
      if (pinch || moved > 12) { pinch = 0; return; }
      const now = Date.now();
      if (now - tap < 300) { clearTimeout(tapT); tap = 0; zoomAt(z.s > 1 ? 1 : 2.5, e.clientX, e.clientY); } // double tap zooms
      else { tap = now; if (e.target.tagName !== 'IMG') tapT = setTimeout(close, 300); } // tap beside the photo closes
    };
    row.addEventListener('pointerup', up); row.addEventListener('pointercancel', up);
    // Two fingers belong to the photo, not the page zoom or the swipe
    row.addEventListener('touchmove', (e) => { if (e.touches.length > 1 || z.s > 1) e.preventDefault(); }, { passive: false });
    row.addEventListener('wheel', (e) => { if (e.ctrlKey || z.s > 1) { e.preventDefault(); zoomAt(z.s * (e.deltaY < 0 ? 1.15 : 0.87), e.clientX, e.clientY); } }, { passive: false });
    v.querySelector('.pics-x').onclick = close; v.querySelector('.pics-x').focus();
    v._key = (e) => { if (e.key === 'Escape') close(); else if (e.key === 'ArrowRight') w.go(w.at() + 1); else if (e.key === 'ArrowLeft') w.go(w.at() - 1); };
    v._size = () => { z = { s: 1, x: 0, y: 0 }; draw(); w.go(cur, true); };
    v._back = back; document.addEventListener('keydown', v._key); window.addEventListener('resize', v._size);
  }
  function close() {
    if (!view) return;
    const v = view; view = null; document.removeEventListener('keydown', v._key); window.removeEventListener('resize', v._size);
    v.remove(); document.documentElement.classList.remove('pics-open'); if (v._back && v._back.focus) v._back.focus({ preventScroll: true });
  }
  window.Pics = { strip, open };
})();
