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
