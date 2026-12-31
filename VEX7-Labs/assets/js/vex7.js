/* Mobile menu: theme button, close on outside tap / Escape */
(() => {
  const nav = document.querySelector('.main-nav'), toggle = document.querySelector('.menu-toggle'), theme = document.querySelector('.theme-toggle');
  if (!nav || !toggle) return;
  const close = () => { if (nav.classList.contains('open')) toggle.click(); };
  document.addEventListener('pointerdown', e => { if (!nav.contains(e.target) && !toggle.contains(e.target)) close(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
})();

/* Globe: colour switch and on-globe country card */
(() => {
  const view = document.getElementById('world-viewport');
  document.querySelectorAll('.cmd').forEach(b => b.addEventListener('click', () => navigator.clipboard?.writeText(b.dataset.copy).then(() => { b.lastElementChild.textContent = '✓'; })));
  if (!view) return;
  const box = document.createElement('div'); box.className = 'globe-box';
  view.before(box); box.append(view);
  const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'btn globe-color'; btn.textContent = 'Renkli';
  btn.onclick = () => { const on = !window.VEX7_COLOR.value; window.VEX7_COLOR.value = on ? 1 : 0; box.classList.toggle('in-color', on); btn.textContent = on ? 'Siyah-beyaz' : 'Renkli'; };
  const card = document.createElement('div'); card.className = 'geo-card'; card.hidden = true; card.setAttribute('aria-live', 'polite');
  box.append(btn, card);
  const data = fetch('https://cdn.jsdelivr.net/npm/world-countries@5.1.0/countries.json').then(r => r.ok ? r.json() : []).catch(() => []);
  const isDay = (lat, lng) => {
    const now = new Date(), rad = Math.PI / 180;
    const day = (now - Date.UTC(now.getUTCFullYear(), 0, 0)) / 864e5;
    const dec = -23.44 * Math.cos(2 * Math.PI * (day + 10) / 365) * rad;
    const hour = (now.getUTCHours() + now.getUTCMinutes() / 60 - 12) * 15 + lng;
    return Math.sin(lat * rad) * Math.sin(dec) + Math.cos(lat * rad) * Math.cos(dec) * Math.cos(hour * rad) > 0;
  };
  let last = 0;
  addEventListener('vex7:country', async ({ detail: p }) => {
    const id = ++last, list = await data;
    if (id !== last) return;
    const c = list.find(x => x.cca3 === p.ADM0_A3 || x.cca3 === p.ISO_A3 || x.cca2 === p.ISO_A2) || {};
    const [lat, lng] = p.LABEL_Y != null ? [p.LABEL_Y, p.LABEL_X] : (c.latlng || []);
    const root = c.idd?.root, suf = c.idd?.suffixes || [];
    const rows = [['Başkent', c.capital?.join(', ')], ['Nüfus', p.POP_EST && Number(p.POP_EST).toLocaleString('tr-TR')], ['Telefon kodu', root && root + (suf.length === 1 ? suf[0] : '')]];
    card.innerHTML = '<button type="button" aria-label="Kapat">×</button><strong></strong><em></em><dl>' + rows.map(() => '<dt></dt><dd></dd>').join('') + '</dl>';
    card.querySelector('strong').textContent = (c.cca2 && new Intl.DisplayNames(['tr'], { type: 'region' }).of(c.cca2)) || p.ADMIN || p.NAME;
    card.querySelector('em').textContent = lat == null ? '' : isDay(lat, lng) ? '☀ Şu an gündüz' : '☾ Şu an gece';
    card.querySelectorAll('dt').forEach((n, i) => { n.textContent = rows[i][0]; n.nextElementSibling.textContent = rows[i][1] || 'Veri yok'; });
    card.querySelector('button').onclick = () => { card.hidden = true; };
    card.hidden = false;
  });
})();

/* 4.2: silver icons instead of emoji and APK/EXE labels */
(() => {
  const P = {
    arrow: 'M7 17 17 7M8 7h9v9', menu: 'M4 7h16M4 12h16M4 17h16', close: 'M6 6l12 12M18 6 6 18', check: 'M5 13l4 4L19 7',
    usb: 'M12 3v15m0-15-3 4h6zM12 15l-5-3V9m5 8 5-3v-4M12 21a2 2 0 1 0 0-4 2 2 0 0 0 0 4',
    spark: 'M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2z', mail: 'M3 6h18v12H3zM3 7l9 7 9-7', search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14M16 16l5 5',
    clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 7v5l3 2', flag: 'M5 21V4h12l-2 4 2 4H5', copy: 'M9 9h11v11H9zM5 15H4V4h11v1',
    sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2', moon: 'M20 15A8 8 0 0 1 9 4a8.5 8.5 0 1 0 11 11',
    android: 'M5 10a7 7 0 0 1 14 0zM8 4 6.5 2M16 4l1.5-2M9 7.5h.01M15 7.5h.01M5 12h14v7H5zM2 12v5M22 12v5M9 19v3M15 19v3',
    windows: 'M3 5.5 10 4.5V11H3zM12 4.2 21 3v8h-9zM3 13h7v6.5l-7-1zM12 13h9v8l-9-1.2z',
    apple: 'M12 8c-2-2-7-1.500-7 4 0 4 3 9 5 9 1 0 1-.6 2-.6s1 .6 2 .6c2 0 4-4 4.500-6-3-1-3.500-5-.5-6.500C16.500 6 14 6.500 12 8M12 8c0-3 1-4.500 3.500-5',
    home: 'M3 11l9-8 9 8M5 10v10h14V10', grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z', info: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 11v6M12 7h.01'
  };
  const icon = n => '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="' + P[n] + '"/></svg>';
  const M = { '↗': 'arrow', '→': 'arrow', '↘': 'arrow', '↔': 'arrow', '☰': 'menu', '✕': 'close', '✓': 'check', '⌁': 'usb', '✦': 'spark', '✧': 'spark', '✳': 'spark', '◈': 'spark', '◇': 'spark', '◎': 'info', '◌': 'clock', '◷': 'clock', '⏱': 'clock', '✉': 'mail', '⌕': 'search', '⚑': 'flag', '⧉': 'copy', '☀': 'sun', '☾': 'moon', '▤': 'grid', '⌘': 'grid' };
  const re = new RegExp('[' + Object.keys(M).join('') + ']');
  const OS = [['android', /APK|Android/, 'Android'], ['windows', /EXE|Windows/, 'Windows'], ['apple', /iOS/, 'iOS']];
  const badge = ([k, , name]) => '<span class="os">' + icon(k) + name + '</span>';
  const paint = () => {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), found = [];
    while (walker.nextNode()) { const n = walker.currentNode; if (re.test(n.data) && !n.parentElement.closest('script,style,textarea,kbd,.search-hint')) found.push(n); }
    found.forEach(n => {
      const span = document.createElement('span'); span.textContent = n.data;
      span.innerHTML = span.innerHTML.replace(new RegExp(re, 'g'), c => icon(M[c]));
      n.replaceWith(...span.childNodes);
    });
    document.querySelectorAll('.product-platform').forEach(el => {
      const list = OS.filter(o => o[1].test(el.textContent));
      if (list.length && !el.querySelector('.os')) el.innerHTML = list.map(badge).join('');
    });
  };
  const nav = { 'index.html': 'home', 'uygulamalar.html': 'grid', 'hakkinda.html': 'info', 'sss.html': 'search', 'guncellemeler.html': 'clock', 'yol-haritasi.html': 'flag', 'gelistirme-laboratuvari.html': 'spark', 'destek.html': 'mail' };
  document.querySelectorAll('.main-nav a').forEach(a => { const n = nav[a.getAttribute('href')]; if (n) a.insertAdjacentHTML('afterbegin', icon(n)); });
  document.querySelector('.hero-meta')?.insertAdjacentHTML('beforebegin', '<div class="os-row">' + OS.map(badge).join('') + '</div>');
  paint();
  new MutationObserver(paint).observe(document.body, { childList: true, subtree: true, characterData: true });
})();
