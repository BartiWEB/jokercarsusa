/* Ocena i opinie Google na stronie: podmienia stałe treści danymi z /api/opinie (gdy są). */
(function () {
  const rev = document.getElementById('revC_b'), rate = document.getElementById('gRate');
  if (!rev && !rate && !document.querySelector('[data-grate]')) return;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const odm = n => n === 1 ? 'opinia' : (n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20)) ? 'opinie' : 'opinii';
  fetch('/api/opinie').then(r => r.json()).then(g => {
    if (!g || !g.rating) return;
    const r = String(Math.round(g.rating * 10) / 10).replace('.', ',');
    if (rate) rate.textContent = r;
    const cnt = document.getElementById('gCount'); if (cnt) cnt.textContent = `${g.count} ${odm(g.count)}`;
    document.querySelectorAll('[data-grate]').forEach(e => e.textContent = r);
    document.querySelectorAll('#mq span').forEach(s => { if (/W GOOGLE$/.test(s.textContent)) s.textContent = r + ' W GOOGLE'; });
    if (rev && g.reviews && g.reviews.length >= 3) {
      rev.innerHTML = g.reviews.map(v => `<div class="rev"><div style="color:#F5A400;letter-spacing:2px">${'★'.repeat(v.rating)}${'☆'.repeat(5 - v.rating)}</div><p style="margin:0;font-size:16px">„${esc(v.text.length > 420 ? v.text.slice(0, 400).replace(/\s+\S*$/, '') + '…' : v.text)}”</p><div style="margin-top:auto;display:flex;align-items:center;gap:10px">${v.photo ? `<img src="${esc(v.photo)}" alt="" width="38" height="38" loading="lazy" referrerpolicy="no-referrer" style="width:38px;height:38px;border-radius:50%">` : `<span style="width:38px;height:38px;border-radius:50%;background:#0B1A30;color:#fff;display:flex;align-items:center;justify-content:center;font:800 15px Montserrat,sans-serif">${esc(v.author[0])}</span>`}<div><b>${esc(v.author)}</b><div style="font-size:12px;color:#5B6B82">${esc(v.when ? v.when + ' · ' : '')}opinia z Google</div></div></div></div>`).join('');
      if (g.url && !document.getElementById('gAll')) rev.insertAdjacentHTML('afterend', `<p id="gAll" style="text-align:center;margin-top:18px"><a href="${esc(g.url)}" target="_blank" rel="noopener" style="font-weight:700;color:#8FB4FF">Zobacz wszystkie opinie w Google →</a></p>`);
    }
  }).catch(() => {});
})();
