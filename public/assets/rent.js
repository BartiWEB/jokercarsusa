/* Wypożyczalnia: kalendarz dni i godzin. Terminy zajęte przez biuro (panel admina → Terminarz) są niedostępne. */
(function () {
  const box = document.getElementById('rentCal'); if (!box) return;
  const form = box.closest('form'), sel = form.querySelector('#rentItem');
  const pad = n => String(n).padStart(2, '0');
  const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const pl = s => s ? s.slice(8, 10) + '.' + s.slice(5, 7) + '.' + s.slice(0, 4) : '';
  const T = (d, h) => d + 'T' + pad(h) + ':00';
  const MON = ['Styczeń', 'Luty', 'Marzec', 'Kwiecień', 'Maj', 'Czerwiec', 'Lipiec', 'Sierpień', 'Wrzesień', 'Październik', 'Listopad', 'Grudzień'];
  let D = { items: { laweta: 'Autolaweta', bus: 'Bus 9-osobowy' }, hours: [7, 20], busy: { laweta: [], bus: [] }, now: '' };
  let cur = new Date(); cur.setDate(1);
  let S = '', E = '', sh = null, eh = null, msg = '';

  box.innerHTML = '<div class="rc" aria-live="polite"></div>';
  const wrap = box.firstChild;
  const odL = document.createElement('label'), doL = document.createElement('label');
  odL.innerHTML = 'Odbiór<span class="rc-dt"><input name="Odbiór – data" readonly placeholder="wybierz w kalendarzu"><select name="Odbiór – godzina" aria-label="Godzina odbioru"></select></span>';
  doL.innerHTML = 'Zwrot<span class="rc-dt"><input name="Zwrot – data" readonly placeholder="wybierz w kalendarzu"><select name="Zwrot – godzina" aria-label="Godzina zwrotu"></select></span>';
  box.after(odL, doL);
  const [odI, odS] = odL.querySelectorAll('input,select'), [doI, doS] = doL.querySelectorAll('input,select');

  const item = () => { const v = sel.value; return Object.keys(D.items).find(k => D.items[k] === v || k === v) || ''; };
  const now = () => D.now || (ymd(new Date()) + 'T' + pad(new Date().getHours()) + ':' + pad(new Date().getMinutes()));
  const busy = () => D.busy[item()] || [];
  const clash = (a, b) => busy().some(([x, y]) => a < y && b > x);
  const nowH = () => now().slice(0, 13) + ':00';
  const [H0, H1] = [() => D.hours[0], () => D.hours[1]];
  const startOk = (d, h) => T(d, h) >= nowH() && !clash(T(d, h), T(d, h + 1));
  const startHours = d => { const r = []; for (let h = H0(); h < H1(); h++) if (startOk(d, h)) r.push(h); return r; };
  const endHours = (d, s, s_h) => { const r = []; for (let h = H0() + 1; h <= H1(); h++) { const to = T(d, h), from = T(s, s_h); if (to > from && !clash(from, to)) r.push(h); } return r; };
  function dayState(d) {
    if (d < now().slice(0, 10)) return 'past';
    const free = startHours(d).length;
    let any = false; for (let h = H0(); h < H1(); h++) if (clash(T(d, h), T(d, h + 1))) { any = true; break; }
    return !free ? (d === now().slice(0, 10) && !any ? 'past' : 'full') : any ? 'part' : 'free';
  }

  function pick(d) {
    msg = '';
    if (!S || E !== S || d < S) { // nowy początek (jedna doba = ten sam dzień)
      const hs = startHours(d); if (!hs.length) return;
      S = E = d; sh = hs[0]; const es = endHours(d, d, sh); eh = es.length ? es[es.length - 1] : null;
      if (eh == null) { msg = 'Ten dzień ma za mało wolnych godzin – wybierz godzinę odbioru lub inny dzień.'; }
    } else { // drugi klik = dzień zwrotu
      const es = endHours(d, S, sh);
      if (!es.length) { msg = 'Między wybranymi dniami jest zajęty termin. Wybierz krótszy okres lub inny dzień.'; draw(); return; }
      E = d; eh = es.includes(sh) ? sh : es[es.length - 1];
    }
    draw();
  }

  function sync() {
    odI.value = pl(S); doI.value = pl(E);
    const sH = S ? startHours(S) : [];
    odS.innerHTML = S ? sH.map(h => `<option value="${pad(h)}:00"${h === sh ? ' selected' : ''}>${pad(h)}:00</option>`).join('') : '<option value="">–</option>';
    const eH = S && E && sh != null ? endHours(E, S, sh) : [];
    if (eh != null && !eH.includes(eh)) eh = eH.length ? eH[eH.length - 1] : null;
    doS.innerHTML = eH.length ? eH.map(h => `<option value="${pad(h)}:00"${h === eh ? ' selected' : ''}>${pad(h)}:00</option>`).join('') : '<option value="">–</option>';
    form._rent = S && E && sh != null && eh != null ? { item: item(), from: T(S, sh), to: T(E, eh) } : null;
  }

  function draw() {
    const y = cur.getFullYear(), m = cur.getMonth(), first = (new Date(y, m, 1).getDay() + 6) % 7, days = new Date(y, m + 1, 0).getDate();
    const minMonth = now().slice(0, 7), thisMonth = y + '-' + pad(m + 1);
    let cells = '';
    for (let i = 0; i < first; i++) cells += '<span></span>';
    for (let i = 1; i <= days; i++) {
      const d = `${thisMonth}-${pad(i)}`, st = item() ? dayState(d) : 'past', inR = S && E && d >= S && d <= E;
      const cls = ['d', 'd-' + st, inR ? 'in' : '', d === S ? 's' : '', d === E ? 'e' : ''].join(' ');
      const t = { past: 'niedostępny', full: 'zajęty', part: 'częściowo zajęty – wybierz wolne godziny', free: 'wolny' }[st];
      cells += `<button type="button" class="${cls}" data-d="${d}" ${st === 'past' || st === 'full' ? 'disabled' : ''} title="${pl(d)}: ${t}">${i}</button>`;
    }
    wrap.innerHTML = `<div class="rc-h"><button type="button" class="rc-n" data-m="-1" ${thisMonth <= minMonth ? 'disabled' : ''} aria-label="Poprzedni miesiąc">‹</button><b>${MON[m]} ${y}</b><button type="button" class="rc-n" data-m="1" aria-label="Następny miesiąc">›</button></div>
    <div class="rc-g">${['Pn', 'Wt', 'Śr', 'Cz', 'Pt', 'So', 'Nd'].map(x => `<i>${x}</i>`).join('')}${cells}</div>
    <div class="rc-l"><span><i class="k-free"></i>wolny</span><span><i class="k-part"></i>częściowo zajęty</span><span><i class="k-full"></i>zajęty</span><span><i class="k-sel"></i>Twój termin</span></div>
    <p class="rc-i">${!item() ? 'Najpierw wybierz, co chcesz wynająć.' : msg ? `<b>${msg}</b>` : !S ? 'Kliknij dzień odbioru, a potem dzień zwrotu (jeden dzień = jeden klik).' : S === E ? 'Kliknij dzień zwrotu, jeśli wynajem ma trwać dłużej, albo wybierz godziny poniżej.' : 'Termin wybrany. Kliknij inny dzień, aby zacząć od nowa.'}</p>`;
    sync();
  }

  wrap.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    if (b.dataset.m) { cur.setMonth(cur.getMonth() + +b.dataset.m); draw(); }
    else if (b.dataset.d) { if (S && E && S !== E) { S = E = ''; } pick(b.dataset.d); }
  });
  odS.onchange = () => { sh = parseInt(odS.value, 10); msg = ''; const es = E ? endHours(E, S, sh) : []; if (E && !es.length) { E = S; } draw(); };
  doS.onchange = () => { eh = parseInt(doS.value, 10); sync(); };
  sel.addEventListener('change', () => { S = E = ''; sh = eh = null; msg = ''; draw(); });
  form._check = () => { if (form._rent) return true; msg = 'Wybierz w kalendarzu dzień i godzinę odbioru oraz zwrotu.'; draw(); wrap.scrollIntoView({ block: 'center', behavior: 'smooth' }); return false; };
  form.addEventListener('sent', () => load());

  // przyciski „Zarezerwuj termin” przy lawecie / busie wybierają pojazd
  document.querySelectorAll('[data-rent]').forEach(a => a.addEventListener('click', () => { const v = D.items[a.dataset.rent]; if (v && sel.value !== v) { sel.value = v; sel.dispatchEvent(new Event('change')); } }));

  async function load() { try { const r = await fetch('/api/terminy'); if (r.ok) D = await r.json(); } catch (e) {} draw(); }
  draw(); load();
})();
