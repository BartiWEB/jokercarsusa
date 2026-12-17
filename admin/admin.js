/* Panel admina JOKER CARS USA – interfejs (dane przez /admin/api/*) */
(function () {
const $ = s => document.querySelector(s), app = $('#app'), who = $('#who'), mod = $('#mod');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = n => n === '' || n == null || isNaN(+n) ? '' : Number(n).toLocaleString('pl-PL');
let curSave = null;
document.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's' && (view === 'edytor' || mode === 'panel') && curSave) { e.preventDefault(); curSave(); } });
let D = null, mode = localStorage.getItem('jcMode') || 'panel', pview = 'auta', view = 'ogloszenia', st = { status: 'all', q: '', cond: '', cat: '', type: '', make: '', model: '', page: 1, sel: new Set() }, dirty = false;

async function api(url, opt = {}) {
  const o = { method: opt.method || 'GET', headers: {} };
  if (opt.body instanceof FormData) o.body = opt.body;
  else if (opt.body !== undefined) { o.headers['Content-Type'] = 'application/json'; o.body = JSON.stringify(opt.body); }
  const r = await fetch('/admin/api/' + url, o);
  let j = {}; try { j = await r.json(); } catch (e) {}
  if (r.status === 401 && url !== 'login') { D = null; render(); throw new Error('login'); }
  if (!r.ok || j.ok === false) { toast(j.error || 'Błąd zapisu (' + r.status + ')'); throw new Error(j.error || r.status); }
  return j;
}
function toast(t) { let e = $('.toast'); if (!e) { e = document.createElement('div'); e.className = 'toast'; e.setAttribute('role', 'status'); document.body.append(e); } e.textContent = t; e.hidden = false; clearTimeout(e._t); e._t = setTimeout(() => e.hidden = true, 3500); }
function modal(html) { mod.innerHTML = `<div class="modal" role="dialog" aria-modal="true"><div class="box2">${html}</div></div>`; const m = mod.firstChild; m.addEventListener('click', e => { if (e.target === m || e.target.closest('[data-x]')) mod.innerHTML = ''; }); const i = m.querySelector('input,select,textarea'); if (i) i.focus(); return m; }
function ask(msg, yes, ok) { const m = modal(`<h3 style="font-size:20px;font-weight:800">${esc(msg)}</h3><div class="row" style="margin-top:18px"><button class="btn ghost sm" data-x>Anuluj</button><button class="btn red sm" data-y>${esc(yes)}</button></div>`); m.querySelector('[data-y]').onclick = () => { mod.innerHTML = ''; ok(); }; }
const nameOf = id => { const c = (D.clients || []).find(x => x.id === id); return c ? `${c.first} ${c.last}` : ''; };
const optList = (arr, v, empty = '— wybierz —') => `<option value="">${empty}</option>` + arr.map(x => { const [val, lab] = Array.isArray(x) ? x : [x, x]; return `<option value="${esc(val)}"${String(val) === String(v) ? ' selected' : ''}>${esc(lab)}</option>`; }).join('');
const COND = { sprzedaz: 'Auta na sprzedaż', klienci: 'Auta klientów' };
const STN = { publish: 'Opublikowano', draft: 'Szkic', trash: 'Kosz' };
addEventListener('beforeunload', e => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });

/* ---------- logowanie ---------- */
let loginFails = 0;
function loginView() {
  who.innerHTML = '';
  const tok = (location.hash.match(/^#reset=([\w-]+)/) || [])[1];
  const card = tok ? `<h1>Nowe hasło</h1><p>Ustaw nowe hasło do panelu admina (min. 10 znaków).</p>
  <form id="rf"><label>Nowe hasło<input type="password" name="p" autocomplete="new-password" minlength="10" required autofocus></label><label>Powtórz hasło<input type="password" name="p2" autocomplete="new-password" minlength="10" required></label><div class="err" id="le" role="alert"></div><button class="btn red" type="submit">Zapisz hasło i zaloguj</button></form>`
    : `<h1>Panel admina</h1><p>Logowanie dla biura JOKER CARS USA.</p>
  <form id="lf"><label>Hasło<input type="password" name="p" autocomplete="current-password" required autofocus></label><div class="err" id="le" role="alert"></div><button class="btn red" type="submit">Zaloguj się</button></form>
  <div id="rs" class="rs${loginFails >= 5 ? ' hot' : ''}"><p id="rsm">${loginFails >= 5 ? 'Kilka nieudanych prób. Możesz dostać link do ustawienia nowego hasła na e-mail biura.' : ''}</p><button type="button" class="lnk" id="rsb">Nie pamiętasz hasła? Wyślij link na e-mail biura</button></div>`;
  app.innerHTML = `<section class="login"><div class="bg"><img src="/assets/laweta.jpg" alt=""></div><div class="lcard">${card}</div></section>`;
  if (tok) {
    $('#rf').onsubmit = async e => { e.preventDefault(); const f = e.target; if (f.p.value !== f.p2.value) return $('#le').textContent = 'Hasła się różnią.';
      try { await api('reset', { method: 'POST', body: { token: tok, password: f.p.value } }); history.replaceState(null, '', '/admin/'); toast('Hasło zmienione.'); await boot(); } catch (er) { $('#le').textContent = er.message; } };
    return;
  }
  $('#lf').onsubmit = async e => { e.preventDefault(); try { await api('login', { method: 'POST', body: { password: e.target.p.value } }); loginFails = 0; await boot(); } catch (er) { if (er.message !== 'login') { loginFails++; $('#le').textContent = er.message; if (loginFails >= 5) { $('#rs').classList.add('hot'); $('#rsm').textContent = 'Kilka nieudanych prób. Możesz dostać link do ustawienia nowego hasła na e-mail biura.'; } } } };
  $('#rsb').onclick = async () => { const b = $('#rsb'); b.disabled = true; try { const r = await api('reset-request', { method: 'POST', body: {} }); $('#rsm').textContent = `Wysłaliśmy link na ${r.to}. Jest ważny 30 minut – sprawdź też SPAM.`; $('#rs').classList.add('hot'); } catch (er) { $('#rsm').textContent = er.message; b.disabled = false; } };
}
async function boot() { if (/^#reset=/.test(location.hash)) { D = null; return render(); } try { D = await api('bootstrap'); } catch (e) { D = null; } render(); }

function topbar() {
  who.innerHTML = `<div class="mode" role="group" aria-label="Część panelu"><button data-mode="panel" aria-pressed="${mode === 'panel'}">Panel klientów</button><button data-mode="www" aria-pressed="${mode === 'www'}">Strona www</button></div><div class="av" aria-hidden="true" title="Joker Cars – administrator">JC</div><button class="btn ghost sm" id="out">Wyloguj</button>`;
  $('#out').onclick = async () => { await api('logout', { method: 'POST' }).catch(() => {}); D = null; render(); };
  who.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => { if (b.dataset.mode === mode) return; if (dirty && !confirm('Masz niezapisane zmiany. Wyjść bez zapisu?')) return; dirty = false; curSave = null; mode = b.dataset.mode; localStorage.setItem('jcMode', mode); render(); });
}
function shell(inner) {
  topbar();
  const items = [['ogloszenia', 'Ogłoszenia'], ['slowniki', 'Słowniki'], ['zapytania', 'Zapytania', D.leadsNew], ['terminarz', 'Terminarz lawety i busa'], ['strony', 'Strony i treści'], ['ustawienia', 'Ustawienia']];
  app.innerHTML = `<div class="ad"><nav class="side" aria-label="Panel">${items.map(([k, t, n]) => `<button data-v="${k}" aria-current="${view === k || (view === 'edytor' && k === 'ogloszenia')}">${t}${n ? `<span class="cnt">${n}</span>` : ''}</button>`).join('')}
  <a class="btn ghost sm" href="/" target="_blank" style="margin-top:auto">Zobacz stronę ↗</a></nav><section class="main" id="main">${inner}</section></div>`;
  app.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { if (dirty && !confirm('Masz niezapisane zmiany. Wyjść bez zapisu?')) return; dirty = false; view = b.dataset.v; render(); });
  return $('#main');
}
function render() {
  if (!D) return loginView();
  curSave = null;
  if (mode === 'panel') return pview === 'klienci' ? clientsView() : carsView();
  if (view === 'klienci') view = 'ogloszenia';
  ({ ogloszenia: listView, edytor: () => editor(st.editId), slowniki: taxView, klienci: clientsView, zapytania: leadsView, terminarz: rentView, strony: pagesView, ustawienia: settingsView })[view]();
}

/* ---------- ogłoszenia: lista jak w WordPress ---------- */
function listView() {
  const L = D.listings, T = D.taxonomies;
  const cnt = s => L.filter(l => s === 'all' ? l.status !== 'trash' : l.status === s).length;
  let f = L.filter(l => st.status === 'all' ? l.status !== 'trash' : l.status === st.status);
  const q = st.q.trim().toLowerCase();
  if (q) f = f.filter(l => [l.title, l.make, l.model, l.slug, l.vin, l.panel && l.panel.vin].join(' ').toLowerCase().includes(q));
  for (const [k, fld] of [['cond', 'condition'], ['cat', 'category'], ['type', 'type'], ['make', 'make'], ['model', 'model']]) if (st[k]) f = f.filter(l => l[fld] === st[k]);
  f.sort((a, b) => String(b.posted).localeCompare(String(a.posted)) || b.id - a.id);
  const per = 20, pages = Math.max(1, Math.ceil(f.length / per)); st.page = Math.min(st.page, pages);
  const rows = f.slice((st.page - 1) * per, st.page * per);
  const models = (T.model || []).filter(m => !st.make || m.startsWith(st.make + '|')).map(m => [m.split('|')[1], m.split('|')[1]]);
  const m = shell(`<div class="row"><h1>Ogłoszenia</h1><button class="btn red sm" id="new">+ Dodaj nowe</button></div>
  <div class="sts">${[['all', 'Wszystkie'], ['publish', 'Opublikowane'], ['draft', 'Szkice'], ['trash', 'Kosz']].map(([k, t]) => `<button data-s="${k}" aria-current="${st.status === k}">${t} (${cnt(k)})</button>`).join(' | ')}</div>
  <div class="flt lf"><select id="bulk" aria-label="Działania masowe"><option value="">Działania masowe</option><option value="publish">Opublikuj</option><option value="draft">Zmień na szkic</option><option value="trash">Przenieś do kosza</option>${st.status === 'trash' ? '<option value="publish">Przywróć</option>' : ''}</select><button class="btn ghost sm" id="apply">Zastosuj</button>
  <select data-f="cond">${optList(T.condition || [], st.cond, 'Wszystkie stany')}</select><select data-f="cat">${optList(T.category || [], st.cat, 'Wszystkie kategorie')}</select><select data-f="type">${optList(T.type || [], st.type, 'Wszystkie typy')}</select>
  <select data-f="make">${optList(T.make || [], st.make, 'Wszystkie marki')}</select><select data-f="model">${optList(models, st.model, 'Wszystkie modele')}</select>
  <input type="search" id="q" placeholder="Szukaj: tytuł, VIN, klient…" value="${esc(st.q)}"></div>
  <table class="tb"><thead><tr><th style="width:36px"><input type="checkbox" id="all" aria-label="Zaznacz / odznacz wszystkie"${rows.length && rows.every(l => st.sel.has(l.id)) ? ' checked' : ''}></th><th class="hm">ID</th><th>Tytuł</th><th class="hm">VIN</th><th>Stan</th><th class="hm">Kategoria</th><th class="hm">Marka</th><th>Cena</th><th class="hm" title="Wyświetlenia ogłoszenia na stronie">👁</th><th title="Wyróżnione">★</th><th class="hm">Data</th><th>Status</th></tr></thead>
  <tbody>${rows.map(l => `<tr><td><input type="checkbox" data-c="${l.id}"${st.sel.has(l.id) ? ' checked' : ''} aria-label="Zaznacz"></td><td class="hm">${l.id}</td>
  <td><a class="tt" href="#" data-e="${l.id}">${esc(l.title)}</a>
  <div class="act"><button data-e="${l.id}">Edytuj</button><a href="/listing/${esc(l.slug)}/" target="_blank">Zobacz</a>${l.status === 'trash' ? `<button data-st="${l.id}:publish">Przywróć</button><button class="dng" data-del="${l.id}">Usuń na stałe</button>` : `<button class="dng" data-st="${l.id}:trash">Kosz</button>`}</div></td>
  <td class="hm" style="font:600 13px ui-monospace,monospace;color:var(--t);white-space:nowrap">${esc(l.vin) || '–'}</td><td>${esc(COND[l.condition])}</td><td class="hm">${esc(l.category)}</td><td class="hm">${esc(l.make)}</td><td>${l.sold ? '<span class="badge b-trash" style="background:rgba(247,39,35,.15);color:#FF8A87">Sprzedane</span>' : l.price ? fmt(l.price) + ' zł' : '—'}</td><td class="hm" style="white-space:nowrap;color:var(--t)" title="Wyświetlenia">${fmt((D.views || {})[l.slug] || 0)}</td>
  <td><button class="star${l.featured ? ' on' : ''}" data-star="${l.id}" aria-label="Wyróżnione">★</button></td><td class="hm">${esc(l.posted)}</td><td><span class="badge b-${l.status}">${STN[l.status]}</span></td></tr>`).join('') || '<tr><td colspan="12" class="empty">Brak ogłoszeń.</td></tr>'}</tbody></table>
  <div class="pg">${f.length} elementów · strona ${st.page} z ${pages} <button data-p="-1" aria-label="Poprzednia">‹</button><button data-p="1" aria-label="Następna">›</button></div>`);
  m.querySelector('#new').onclick = () => { st.editId = 'new'; view = 'edytor'; render(); };
  m.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { st.status = b.dataset.s; st.page = 1; st.sel.clear(); listView(); });
  m.querySelectorAll('[data-f]').forEach(s => s.onchange = () => { st[s.dataset.f] = s.value; if (s.dataset.f === 'make') st.model = ''; st.page = 1; listView(); });
  const qi = m.querySelector('#q'); qi.oninput = () => { st.q = qi.value; st.page = 1; const p = qi.selectionStart; listView(); const n = $('#q'); n.focus(); n.setSelectionRange(p, p); };
  m.querySelectorAll('[data-e]').forEach(b => b.onclick = e => { e.preventDefault(); st.editId = +b.dataset.e; view = 'edytor'; render(); });
  const allSync = () => { const a = m.querySelector('#all'), k = rows.filter(l => st.sel.has(l.id)).length; a.checked = !!rows.length && k === rows.length; a.indeterminate = k > 0 && k < rows.length; };
  m.querySelectorAll('[data-c]').forEach(c => c.onchange = () => { c.checked ? st.sel.add(+c.dataset.c) : st.sel.delete(+c.dataset.c); allSync(); });
  allSync();
  m.querySelector('#all').onchange = e => { rows.forEach(l => e.target.checked ? st.sel.add(l.id) : st.sel.delete(l.id)); listView(); };
  m.querySelector('#apply').onclick = async () => { const s = m.querySelector('#bulk').value; if (!s || !st.sel.size) return toast('Zaznacz ogłoszenia i wybierz działanie.'); await api('listings/bulk', { method: 'POST', body: { ids: [...st.sel], status: s } }); D.listings.forEach(l => { if (st.sel.has(l.id)) l.status = s; }); st.sel.clear(); toast('Zmieniono status.'); listView(); };
  m.querySelectorAll('[data-st]').forEach(b => b.onclick = async () => { const [id, s] = b.dataset.st.split(':'); await api('listings/bulk', { method: 'POST', body: { ids: [+id], status: s } }); D.listings.find(l => l.id === +id).status = s; listView(); });
  m.querySelectorAll('[data-del]').forEach(b => b.onclick = () => ask('Usunąć ogłoszenie na stałe? Zdjęcia też zostaną usunięte.', 'Usuń na stałe', async () => { await api('listings/' + b.dataset.del, { method: 'DELETE' }); D.listings = D.listings.filter(l => l.id !== +b.dataset.del); listView(); }));
  m.querySelectorAll('[data-star]').forEach(b => b.onclick = async () => { const l = D.listings.find(x => x.id === +b.dataset.star); const r = await api('listings/' + l.id, { method: 'PUT', body: { featured: !l.featured } }); Object.assign(l, r.listing); listView(); });
  m.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { st.page = Math.max(1, Math.min(pages, st.page + +b.dataset.p)); listView(); });
}

/* ---------- edytor ogłoszenia ---------- */
function editor(id) {
  const T = D.taxonomies;
  const l = id === 'new' ? { id: null, title: '', slug: '', status: 'draft', condition: 'sprzedaz', category: '', type: '', make: '', model: '', price: '', featured: false, posted: new Date().toISOString().slice(0, 10), year: '', miles: '', engine: '', power: '', cylinders: '', fuel: '', gearbox: '', drive: '', color: '', doors: '', equipment: [], description: '', gallery: [], transport: 0, extra: [], panel: null }
    : JSON.parse(JSON.stringify(D.listings.find(x => x.id === id)));
  if (!l) { view = 'ogloszenia'; return render(); }
  const P = l.panel || { client: '', vin: '', buy: '', container: '', carrier: '', tracking: '', port: '', auth: '', tr: false, ex: false, doc: 0, port_ph: [], appr: [], docs_f: [] };
  const sel = (n, arr, v, lab) => `<label>${lab}<select name="${n}">${optList(arr, v)}</select></label>`;
  const inp = (n, v, lab, t = 'text', extra = '') => `<label>${lab}<input name="${n}" type="${t}" value="${esc(v)}" ${extra}></label>`;
  const models = () => (T.model || []).filter(m => !l.make || m.startsWith(l.make + '|')).map(m => m.split('|')[1]);
  const privGal = (kind, key) => (P[key] || []).length ? `<div class="gal2">${P[key].map(f => `<figure style="cursor:zoom-in">${kind === 'docs' ? `<a href="/admin/api/listings/${l.id}/private/docs/${esc(f.name)}" target="_blank" style="display:grid;place-items:center;height:100%;color:#fff;font-size:13px;padding:8px;text-align:center">📄 ${esc(f.orig || f.name)}</a>` : `<img src="/admin/api/listings/${l.id}/private/${kind}/${esc(f.name)}" alt="" loading="lazy">`}<button type="button" data-prm="${kind}:${esc(f.name)}" aria-label="Usuń">✕</button></figure>`).join('')}</div>` : '<p class="sub">Brak plików.</p>';
  const m = shell(`<div class="row"><h1>${id === 'new' ? 'Nowe ogłoszenie' : 'Edytuj ogłoszenie'}</h1><div class="tools" style="margin:0"><button class="btn ghost sm" id="back">← Lista</button>${l.id ? `<a class="btn ghost sm" href="/listing/${esc(l.slug)}/" target="_blank">Zobacz na stronie ↗</a>` : ''}</div></div>
  <form id="ef" class="edgrid" autocomplete="off">
  <div>
   <div class="card"><div class="fg">${inp('title', l.title, 'Tytuł *', 'text', 'required style="font-weight:800"')}${inp('slug', l.slug, 'Adres: /listing/…/', 'text', 'placeholder="tworzy się z tytułu"')}${inp('vin', l.vin || (l.panel && l.panel.vin) || '', 'VIN', 'text', 'style="text-transform:uppercase" maxlength="17" placeholder="widoczny tylko w panelu"')}</div>
    <div class="sec-t">Dane pojazdu</div>
    <div class="fg">${sel('make', T.make || [], l.make, 'Marka')}<label>Model<select name="model">${optList(models(), l.model)}</select></label>${inp('year', l.year, 'Rok')}${inp('miles', l.miles, 'Przebieg (mile)', 'text', 'inputmode="numeric"')}
    ${inp('engine', l.engine, 'Silnik')}${inp('power', l.power, 'Moc')}${sel('cylinders', T.cylinders || [], l.cylinders, 'Cylindry')}${sel('fuel', T.fuel || [], l.fuel, 'Rodzaj paliwa')}
    ${sel('gearbox', T.gearbox || [], l.gearbox, 'Skrzynia biegów')}${sel('drive', T.drive || [], l.drive, 'Typ napędu')}${sel('color', T.color || [], l.color, 'Kolor')}${sel('doors', T.doors || [], l.doors, 'Drzwi')}</div>
    <div class="sec-t">Opis</div>
    <div class="rte"><div class="tbar"><button type="button" data-cmd="bold" title="Pogrubienie"><b>B</b></button><button type="button" data-cmd="italic" title="Kursywa"><i>I</i></button><button type="button" data-cmd="insertUnorderedList" title="Lista">•</button><button type="button" data-cmd="formatBlock:p" title="Akapit">¶</button><button type="button" data-cmd="removeFormat" title="Wyczyść formatowanie">✕</button></div><div contenteditable="true" id="desc">${l.description}</div></div>
    <div class="sec-t">Wyposażenie</div><div class="eqs">${(T.equipment || []).map(e => `<label><input type="checkbox" name="eq" value="${esc(e)}"${l.equipment.includes(e) ? ' checked' : ''}>${esc(e)}</label>`).join('')}</div>
   </div>
   <div class="card"><div class="row"><h3>Galeria (zdjęcia z aukcji)</h3><span class="sub">Przeciągnij, by zmienić kolejność. Pierwsze = okładka.</span></div>
    <div class="gal2" id="gal">${l.gallery.map((u, i) => `<figure draggable="true" data-i="${i}"><img src="${esc(u)}" alt="" loading="lazy"><button type="button" data-gdel="${i}" aria-label="Usuń zdjęcie">✕</button></figure>`).join('')}</div>
    <div class="tools"><label class="btn ghost sm" style="cursor:pointer">+ Wgraj zdjęcia<input type="file" accept="image/*" multiple id="gup" hidden></label><input class="inp" id="gurl" placeholder="…albo wklej link do zdjęcia https://" style="flex:1 1 240px"><button type="button" class="btn ghost sm" id="gadd">Dodaj link</button></div></div>
  </div>
  <aside><div class="card"><h3>Publikacja</h3><div class="fg" style="grid-template-columns:1fr;margin-top:12px">
   <label>Status<select name="status">${Object.entries(STN).map(([k, t]) => `<option value="${k}"${l.status === k ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
   <label>Stan<select name="condition">${(T.condition || []).map(([k, t]) => `<option value="${k}"${l.condition === k ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label>
   ${sel('category', T.category || [], l.category, 'Kategoria')}${sel('type', T.type || [], l.type, 'Typ nadwozia')}
   ${inp('price', l.price, 'Cena (zł, pod dom)', 'text', 'inputmode="numeric" placeholder="np. 148000"')}
   <label>Etap transportu<select name="transport"><option value="0">— nie pokazuj —</option>${D.STATUS.slice(1).map((t, i) => `<option value="${i + 1}"${+l.transport === i + 1 ? ' selected' : ''}>${i + 1}. ${esc(t)}</option>`).join('')}</select></label>
   <label class="sw2">Wyróżnione ★<input type="checkbox" name="featured"${l.featured ? ' checked' : ''}></label>
   <label class="sw2">Sprzedane ✓<input type="checkbox" name="sold"${l.sold ? ' checked' : ''}></label>
   ${inp('posted', l.posted, 'Data publikacji', 'date')}
  </div><button class="btn red" type="submit" style="width:100%;margin-top:14px">Zapisz</button>
  ${l.id ? `<button type="button" class="btn ghost sm" id="trash" style="width:100%;margin-top:8px">${l.status === 'trash' ? 'Przywróć z kosza' : 'Przenieś do kosza'}</button>` : ''}
  <p class="sub" style="font-size:13px;margin-top:10px">Skrót: Ctrl+S</p></div></aside></form>`);
  const f = m.querySelector('#ef');
  f.addEventListener('input', () => dirty = true);
  m.querySelector('#back').onclick = () => { if (dirty && !confirm('Masz niezapisane zmiany. Wyjść bez zapisu?')) return; dirty = false; view = 'ogloszenia'; render(); };
  f.make.onchange = () => { l.make = f.make.value; f.model.innerHTML = optList(models(), ''); };
  m.querySelectorAll('[data-cmd]').forEach(b => b.onclick = () => { const [c, v] = b.dataset.cmd.split(':'); m.querySelector('#desc').focus(); document.execCommand(c, false, v); dirty = true; });
  m.querySelector('#desc').addEventListener('paste', e => { e.preventDefault(); document.execCommand('insertText', false, (e.clipboardData || window.clipboardData).getData('text/plain')); });
  // galeria
  const drawGal = () => { const g = m.querySelector('#gal'); g.innerHTML = l.gallery.map((u, i) => `<figure draggable="true" data-i="${i}"><img src="${esc(u)}" alt="" loading="lazy"><button type="button" data-gdel="${i}" aria-label="Usuń zdjęcie">✕</button></figure>`).join(''); dirty = true; };
  const g = m.querySelector('#gal'); let dragI = null;
  g.addEventListener('dragstart', e => { const fg = e.target.closest('figure'); if (!fg) return; dragI = +fg.dataset.i; fg.classList.add('drag'); });
  g.addEventListener('dragover', e => e.preventDefault());
  g.addEventListener('drop', e => { e.preventDefault(); const fg = e.target.closest('figure'); if (!fg || dragI === null) return; const to = +fg.dataset.i; const [x] = l.gallery.splice(dragI, 1); l.gallery.splice(to, 0, x); dragI = null; drawGal(); });
  g.addEventListener('click', e => { const b = e.target.closest('[data-gdel]'); if (b) { l.gallery.splice(+b.dataset.gdel, 1); drawGal(); } });
  m.querySelector('#gup').onchange = async e => { const fd = new FormData(); [...e.target.files].forEach(x => fd.append('files', x)); toast('Wgrywam ' + e.target.files.length + ' zdj.…'); const r = await api('upload', { method: 'POST', body: fd }); l.gallery.push(...r.urls); drawGal(); toast('Dodano ' + r.urls.length + ' zdj. Pamiętaj o „Zapisz”.'); };
  m.querySelector('#gadd').onclick = () => { const u = m.querySelector('#gurl').value.trim(); if (!/^https?:\/\//.test(u)) return toast('Wklej link zaczynający się od https://'); l.gallery.push(u); m.querySelector('#gurl').value = ''; drawGal(); };
  // pliki prywatne
  m.querySelectorAll('[data-pup]').forEach(inp => inp.onchange = async () => { const all = [...inp.files]; let r; for (let i = 0; i < all.length; i += 8) { const fd = new FormData(); all.slice(i, i + 8).forEach(x => fd.append('files', x)); toast(`Wgrywam ${Math.min(i + 8, all.length)} / ${all.length}…`); r = await api(`listings/${l.id}/private/${inp.dataset.pup}`, { method: 'POST', body: fd }); } if (r) upd(r.listing); toast(`Dodano ${all.length} plików.`); editor(l.id); });
  m.querySelectorAll('[data-prm]').forEach(b => b.onclick = () => ask('Usunąć ten plik?', 'Usuń', async () => { const [k, n] = b.dataset.prm.split(':'); const r = await api(`listings/${l.id}/private/${k}/${encodeURIComponent(n)}`, { method: 'DELETE' }); upd(r.listing); editor(l.id); }));
  const upd = nl => { const i = D.listings.findIndex(x => x.id === nl.id); if (i >= 0) D.listings[i] = nl; else D.listings.unshift(nl); };
  const nc = m.querySelector('#newcl'); if (nc) nc.onclick = () => addClient(c => { f.p_client.innerHTML = optList(D.clients.map(x => [x.id, `${x.first} ${x.last} · ${x.email}`]), c.id, '— brak —'); dirty = true; });
  const tr = m.querySelector('#trash'); if (tr) tr.onclick = async () => { const s = l.status === 'trash' ? 'draft' : 'trash'; await api('listings/bulk', { method: 'POST', body: { ids: [l.id], status: s } }); D.listings.find(x => x.id === l.id).status = s; dirty = false; view = 'ogloszenia'; render(); };
  const save = async () => {
    if (!f.title.value.trim()) { f.title.focus(); return toast('Wpisz tytuł.'); }
    const body = { title: f.title.value, slug: f.slug.value, status: f.status.value, condition: f.condition.value, category: f.category.value, type: f.type.value, make: f.make.value, model: f.model.value,
      price: f.price.value, featured: f.featured.checked, sold: f.sold.checked, vin: f.vin.value, posted: f.posted.value, year: f.year.value, miles: f.miles.value, engine: f.engine.value, power: f.power.value, cylinders: f.cylinders.value, fuel: f.fuel.value,
      gearbox: f.gearbox.value, drive: f.drive.value, color: f.color.value, doors: f.doors.value, equipment: [...f.querySelectorAll('[name=eq]:checked')].map(x => x.value),
      description: m.querySelector('#desc').innerHTML.trim(), gallery: l.gallery, transport: +f.transport.value, extra: l.extra || [] };
    const r = l.id ? await api('listings/' + l.id, { method: 'PUT', body }) : await api('listings', { method: 'POST', body });
    upd(r.listing); dirty = false; toast('Zapisano: ' + r.listing.title); st.editId = r.listing.id; editor(r.listing.id);
  };
  f.onsubmit = e => { e.preventDefault(); save().catch(() => {}); };
  curSave = () => save().catch(() => {});
  m.querySelectorAll('.gal2 img').forEach(i => i.parentElement.addEventListener('dblclick', () => window.open(i.src, '_blank')));
}

/* ---------- słowniki ---------- */
const TX = [['condition', 'Stan (rodzaj ogłoszenia)'], ['category', 'Kategorie'], ['type', 'Typy nadwozia'], ['make', 'Marki'], ['model', 'Modele'], ['drive', 'Typy napędów'], ['gearbox', 'Skrzynie biegów'], ['fuel', 'Rodzaje paliwa'], ['cylinders', 'Cylindry'], ['color', 'Kolory'], ['doors', 'Drzwi'], ['equipment', 'Wyposażenie']];
function taxView() {
  const T = JSON.parse(JSON.stringify(D.taxonomies));
  const item = (k, v, i) => k === 'condition' ? `<li><input class="inp" value="${esc(v[1])}" data-k="${k}" data-i="${i}" aria-label="Nazwa"><span class="sub" style="font-size:12px">${esc(v[0])}</span></li>`
    : k === 'model' ? `<li><select class="inp" data-k="model" data-i="${i}" data-p="0" style="width:40%">${optList(T.make, v.split('|')[0], 'Marka')}</select><input class="inp" value="${esc(v.split('|')[1])}" data-k="model" data-i="${i}" data-p="1" aria-label="Model"><button type="button" class="mini" data-rm="${k}:${i}" aria-label="Usuń">✕</button></li>`
    : `<li><input class="inp" value="${esc(v)}" data-k="${k}" data-i="${i}" aria-label="Nazwa"><button type="button" class="mini" data-rm="${k}:${i}" aria-label="Usuń">✕</button></li>`;
  const draw = () => {
    const m = shell(`<h1>Słowniki</h1><p class="sub">Listy do wyboru w ogłoszeniach (jak kategorie w WordPressie). Zmiana nazwy nie zmienia starych ogłoszeń.</p>
    <div class="tx">${TX.map(([k, t]) => `<div class="card"><div class="row"><h3>${t}</h3><span class="sub">${(T[k] || []).length}</span></div><ul>${(T[k] || []).map((v, i) => item(k, v, i)).join('')}</ul>${k !== 'condition' ? `<button type="button" class="btn ghost sm" data-add="${k}" style="margin-top:10px">+ Dodaj</button>` : ''}</div>`).join('')}</div>
    <div class="save-bar"><span class="sub">Pamiętaj o zapisie.</span><button class="btn red sm" id="sv">Zapisz słowniki</button></div>`);
    m.querySelectorAll('input[data-k],select[data-k]').forEach(x => x.oninput = x.onchange = () => {
      const k = x.dataset.k, i = +x.dataset.i; dirty = true;
      if (k === 'condition') T[k][i][1] = x.value;
      else if (k === 'model') { const p = T.model[i].split('|'); p[+x.dataset.p] = x.value; T.model[i] = p.join('|'); }
      else T[k][i] = x.value;
    });
    m.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => { const [k, i] = b.dataset.rm.split(':'); T[k].splice(+i, 1); dirty = true; draw(); });
    m.querySelectorAll('[data-add]').forEach(b => b.onclick = () => { const k = b.dataset.add; (T[k] = T[k] || []).push(k === 'model' ? (T.make[0] || '') + '|' : ''); dirty = true; draw(); const ins = [...m.querySelectorAll(`[data-k="${k}"]`)]; });
    m.querySelector('#sv').onclick = async () => {
      for (const [k] of TX) if (k !== 'condition') T[k] = [...new Set((T[k] || []).map(s => String(s).trim()).filter(s => s && !/\|$/.test(s)))];
      ['make', 'model', 'equipment'].forEach(k => T[k].sort((a, b) => a.localeCompare(b, 'pl')));
      const r = await api('taxonomies', { method: 'PUT', body: T }); D.taxonomies = r.taxonomies; dirty = false; toast('Zapisano słowniki.'); taxView();
    };
  };
  draw();
}

/* ---------- klienci ---------- */
function mailBox(r) {
  modal(`<h2 class="h2" style="font-size:24px">Kod logowania dla klienta</h2><p class="sub">${r.smtp ? 'E-mail został wysłany do klienta.' : '<b style="color:var(--y)">SMTP nie jest ustawiony – e-mail NIE został wysłany.</b> Przekaż klientowi kod sam (SMS / WhatsApp).'}</p>
  <div class="mail">${esc(r.mail)}</div><div class="row" style="margin-top:16px"><button class="btn ghost sm" id="cp">Kopiuj treść</button><button class="btn red sm" data-x>Gotowe</button></div>`);
  $('#cp').onclick = () => navigator.clipboard.writeText(r.mail).then(() => toast('Skopiowano.'));
}
function addClient(done) {
  const m = modal(`<h2 class="h2" style="font-size:26px">Nowy klient</h2><form class="fg" id="nc" style="margin-top:16px">
  <label>Imię<input name="first" required></label><label>Nazwisko<input name="last" required></label><label>E-mail<input name="email" type="email" required></label><label>Telefon<input name="phone" type="tel"></label>
  <label style="grid-column:1/-1">Adres<input name="address"></label><label>Kod pocztowy<input name="zip"></label><label>Miejscowość<input name="city"></label>
  <label class="sw2" style="grid-column:1/-1">Wyślij od razu e-mail z kodem logowania<input type="checkbox" name="send" checked></label>
  <div class="row" style="grid-column:1/-1"><button class="btn ghost sm" type="button" data-x>Anuluj</button><button class="btn red sm" type="submit">Utwórz konto</button></div></form>`);
  m.querySelector('#nc').onsubmit = async e => { e.preventDefault(); const f = e.target;
    const r = await api('clients', { method: 'POST', body: { first: f.first.value, last: f.last.value, email: f.email.value, phone: f.phone.value, address: f.address.value, zip: f.zip.value, city: f.city.value, send: f.send.checked } });
    D.clients.push(r.client); if (f.send.checked) mailBox(r); else { modal(`<h3>Konto utworzone</h3><p class="sub">Kod jednorazowy: <b style="color:#fff;font-size:20px">${esc(r.code)}</b> (ważny 30 dni)</p><button class="btn red sm" data-x style="margin-top:14px">OK</button>`); }
    done && done(r.client); };
}
/* ---------- PANEL KLIENTÓW: auta osobno od ogłoszeń (nie trafiają na stronę www) ---------- */
const carName = c => [nameOf(c.client) || 'Bez klienta', c.make || '—', c.model || '—', c.vin || 'brak VIN'].join(' - ');
const carSrc = (c, kind, f) => f.url || `/admin/api/cars/${c.id}/plik/${kind}/${encodeURIComponent(f.name)}`;
const TRS = () => ['Zakupione – czeka na odbiór z aukcji', ...[1, 2, 3, 4, 5].map(i => D.STATUS[i])];
function pshell(inner) {
  topbar();
  const nc = (D.cars || []).length, nk = (D.clients || []).length;
  app.innerHTML = `<section class="pw w"><div class="ptabs" role="group" aria-label="Panel klientów"><button data-pv="auta" aria-pressed="${pview === 'auta'}">Auta klientów <span>${nc}</span></button><button data-pv="klienci" aria-pressed="${pview === 'klienci'}">Klienci <span>${nk}</span></button></div><div id="main">${inner}</div></section>`;
  app.querySelectorAll('[data-pv]').forEach(b => b.onclick = () => { if (dirty && !confirm('Masz niezapisane zmiany. Wyjść bez zapisu?')) return; dirty = false; pview = b.dataset.pv; render(); });
  return $('#main');
}
const apprChip = c => { const L = c.appr || [], n = L.length, k = L.filter(f => f.by === 'klient').length; return n ? `<span class="achip${n >= 20 ? ' ok' : ''}" title="Zdjęcia do wyceny rzeczoznawcy${k ? ` (od klienta: ${k})` : ''}">📷 Rzeczoznawca ${n}/20${k ? ' · od klienta ' + k : ''}</span>` : ''; };
let carsAt = 0;
function carsView() {
  if (Date.now() - carsAt > 4000) { carsAt = Date.now(); const before = JSON.stringify(D.cars); api('cars').then(r => { if (JSON.stringify(r.cars) !== before && mode === 'panel' && pview === 'auta' && !document.querySelector('details.pc[open] form')) { D.cars = r.cars; carsView(); } else D.cars = r.cars.map(c => (D.cars.find(x => x.id === c.id && document.querySelector(`details.pc[open][data-id="${c.id}"] form`)) || c)); }).catch(() => {}); }
  const q = (st.pq || '').trim().toLowerCase();
  const list = (D.cars || []).filter(c => !q || `${carName(c)} ${nameOf(c.client)} ${(D.clients.find(k => k.id === c.client) || {}).email || ''} ${(D.clients.find(k => k.id === c.client) || {}).phone || ''}`.toLowerCase().includes(q));
  const m = pshell(`<div class="row"><h1>Auta klientów</h1><button class="btn red sm" id="addcar">+ Dodaj auto</button></div>
  <p class="sub">Widzisz tylko Ty i klient, do którego auto należy. Te auta nie pokazują się na stronie www.</p>
  <div class="flt"><input type="search" id="pq" placeholder="Szukaj: wklej VIN albo wpisz imię i nazwisko klienta…" value="${esc(st.pq || '')}" autocomplete="off"></div>
  <div id="newbox"></div>
  <div class="plist">${list.map(c => `<details class="pc" data-id="${c.id}"${st.openCar === c.id ? ' open' : ''}><summary><span>${esc(carName(c))}</span>${apprChip(c)}</summary><div class="pcb"></div><button type="button" class="pc-up" aria-label="Zwiń kartę auta" title="Zwiń kartę">⌃<span>Zwiń</span></button></details>`).join('') || `<p class="sub" style="margin-top:20px">${q ? 'Nic nie znaleziono.' : 'Brak aut. Kliknij „+ Dodaj auto”.'}</p>`}</div>`);
  const pi = m.querySelector('#pq'); pi.oninput = () => { st.pq = pi.value; carsView(); const n = $('#pq'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); };
  m.querySelector('#addcar').onclick = () => { const b = m.querySelector('#newbox'); b.innerHTML = `<details class="pc" open><summary>Nowe auto</summary><div class="pcb"></div><button type="button" class="pc-up" aria-label="Zwiń kartę auta" title="Zwiń kartę">⌃<span>Zwiń</span></button></details>`; carForm(null, b.querySelector('.pcb')); b.scrollIntoView({ behavior: 'smooth' }); };
  m.querySelectorAll('details.pc[data-id]').forEach(d => {
    const fill = async () => { if (d.open && !d.querySelector('form')) { const id = +d.dataset.id; try { const r = await api('cars'); D.cars = r.cars; } catch (e) {} if (d.open && !d.querySelector('form')) carForm(D.cars.find(c => c.id === id), d.querySelector('.pcb')); } if (d.open) st.openCar = +d.dataset.id; else if (st.openCar === +d.dataset.id) st.openCar = null; };
    d.addEventListener('toggle', fill); fill();
  });
  if (!carsView.up) { carsView.up = 1; document.addEventListener('click', e => { const u = e.target.closest('.pc-up'); if (!u) return; e.preventDefault(); const d = u.closest('details.pc'); if (!d) return; d.open = false; if (st.openCar === +d.dataset.id) st.openCar = null; const top = d.getBoundingClientRect().top; if (top < 0) d.scrollIntoView({ block: 'start' }); }); }
  if (st.openCar && !st.noJump) { const d = m.querySelector(`details[data-id="${st.openCar}"]`); if (d) setTimeout(() => d.scrollIntoView({ block: 'start' }), 0); }
  st.noJump = false;
}
function carForm(c0, box) {
  const c = c0 || { id: null, client: '', make: '', model: '', vin: '', buy: '', year: '', engine: '', miles: '', port: '', transport: 0, container: '', carrier: '', tracking: '', auth: '', tr: false, ex: false, doc: 0, auction: [], port_ph: [], appr: [], docs_f: [] };
  const T = D.taxonomies || {};
  const k = D.clients.find(x => x.id === c.client) || null;
  const i = (n, v, lab, t = 'text', extra = '') => `<label>${lab}<input name="${n}" type="${t}" value="${esc(v)}" ${extra}></label>`;
  const KEYS = { auction: 'auction', port: 'port_ph', appr: 'appr', docs: 'docs_f' };
  const ACC = kind => kind === 'docs' ? 'image/*,.pdf,.doc,.docx,.xls,.xlsx,.odt,.ods,.txt' : 'image/*';
  const pend = { auction: [], port: [], appr: [], docs: [] };
  const gal = (kind, key, label) => {
    const L = c[key] || [];
    return `<div class="sec"><div class="row"><h3>${label}${kind === 'appr' ? ` <span style="color:${L.length >= 20 ? 'var(--gr)' : 'var(--y)'}">${L.length} / 20</span>` : ` <span class="sub" style="font-size:14px">(${L.length})</span>`}</h3>${L.some(f => f.name) ? `<a class="btn wh sm" href="/admin/api/cars/${c.id}/zip/${kind}">Pobierz wszystkie (ZIP)</a>` : ''}</div>
    ${L.length > 1 ? `<div class="seltools" data-st="${kind}" data-total="${L.length}"><button type="button" class="btn ghost sm" data-selall>Zaznacz wszystkie</button><button type="button" class="btn ghost sm" data-delsel disabled>Usuń zaznaczone (0)</button><button type="button" class="btn ghost sm dng" data-delall>Usuń wszystkie (${L.length})</button></div>` : ''}
    ${L.length ? `<div class="gal2">${L.map((f, n) => `<figure>${kind === 'docs' ? `<a href="${esc(carSrc(c, kind, f))}" target="_blank" class="doc">📄 ${esc(f.orig || f.url || f.name)}</a>` : `<a href="${esc(carSrc(c, kind, f))}" target="_blank"><img src="${esc(carSrc(c, kind, f) + (f.name ? '?t=1' : ''))}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer"></a>`}${f.by === 'klient' ? '<span class="by">klient</span>' : ''}<label class="fsel" title="Zaznacz do usunięcia"><input type="checkbox" data-pick="${kind}" value="${n}"></label><button type="button" data-del="${kind}:${n}" aria-label="Usuń">✕</button></figure>`).join('')}</div>` : `<p class="sub">${kind === 'appr' ? 'Brak zdjęć. Wgrywa je biuro albo klient w swoim panelu (min. 20).' : 'Brak plików.'}</p>`}
    <label class="dropz" data-dz="${kind}"><input type="file" accept="${ACC(kind)}" multiple data-up="${kind}" hidden><b>⬇ Przeciągnij tu ${kind === 'docs' ? 'pliki' : 'zdjęcia'} z komputera</b><span>albo kliknij, żeby wybrać (można zaznaczyć wiele naraz)</span><span class="pend" data-pend="${kind}"></span></label>
    <div class="tools" style="margin-top:10px">
    ${c.id && kind !== 'appr' ? `<input class="inp" data-lnk="${kind}" placeholder="…albo wklej link(i) do zdjęć https://" style="flex:1 1 260px"><button type="button" class="btn ghost sm" data-addl="${kind}">Dodaj link</button>` : ''}</div></div>`;
  };
  box.innerHTML = `<form class="cf" autocomplete="off">
  <div class="sec"><div class="row"><h3>Klient</h3>${k ? `<span class="badge ${k.active ? 'b-publish' : 'b-draft'}">${k.active ? 'Konto aktywne' : 'Czeka na 1. logowanie'}</span>` : ''}</div>
   <div class="fg"><label style="grid-column:1/-1">Wybierz klienta<select name="client"><option value="">— wybierz klienta —</option><option value="__new"${!c.id && !c.client ? ' selected' : ''}>+ Nowy klient</option>${D.clients.map(x => `<option value="${x.id}"${x.id === c.client ? ' selected' : ''}>${esc(x.first)} ${esc(x.last)} · ${esc(x.email)}</option>`).join('')}</select></label></div>
   <div class="fg" id="kf">${i('k_first', k ? k.first : '', 'Imię')}${i('k_last', k ? k.last : '', 'Nazwisko')}${i('k_phone', k ? k.phone : '', 'Telefon', 'tel')}${i('k_email', k ? k.email : '', 'E-mail (login do panelu)', 'text', 'inputmode="email"')}
   ${i('k_address', k ? k.address : '', 'Adres (ulica, nr)')}${i('k_zip', k ? k.zip : '', 'Kod pocztowy', 'text', 'placeholder="00-000"')}${i('k_city', k ? k.city : '', 'Miejscowość')}
   <label class="sw2" id="ksend" style="align-self:end"${k ? ' hidden' : ''}>Wyślij klientowi e-mail z dostępem do panelu<input type="checkbox" name="k_send" checked></label></div>
   ${k ? `<div class="tools" style="margin-top:10px"><button type="button" class="btn ghost sm" id="kcode">${k.active ? 'Wyślij nowy kod (reset hasła)' : 'Wyślij ponownie dostęp do panelu'}</button></div>` : ''}</div>
  <div class="sec"><h3>Dane auta</h3><div class="fg">
   <label>Marka<input name="make" value="${esc(c.make)}" list="dl-make"></label><datalist id="dl-make">${(T.make || []).map(x => `<option value="${esc(x)}">`).join('')}</datalist>
   ${i('model', c.model, 'Model')}${i('vin', c.vin, 'VIN', 'text', 'style="text-transform:uppercase" maxlength="17"')}${i('buy', c.buy, 'Data zakupu', 'date')}
   ${i('year', c.year, 'Rocznik', 'text', 'inputmode="numeric" maxlength="4"')}${i('engine', c.engine, 'Silnik', 'text', 'placeholder="np. 3.0 benzyna"')}${i('miles', c.miles, 'Przebieg (mile)', 'text', 'inputmode="numeric"')}${i('port', c.port, 'Port wysyłkowy', 'text', 'placeholder="np. NYC, Savannah"')}</div></div>
  <div class="sec"><h3>Transport i odprawa</h3><div class="fg">
   <label class="stsel">Etap transportu<select name="transport">${TRS().map((t, n) => `<option value="${n}"${n === (+c.transport || 0) ? ' selected' : ''}>${n ? n + '. ' : ''}${esc(t)}</option>`).join('')}</select></label>
   ${i('container', c.container, 'Numer kontenera')}${i('carrier', c.carrier, 'Przewoźnik')}${i('tracking', c.tracking, 'Link do trackingu auta', 'text', 'inputmode="url" placeholder="https://"')}
   <label style="grid-column:1/-1">Link: upoważnienie do odprawy celnej (klient kliknie i uzupełni)<input name="auth" type="text" inputmode="url" value="${esc(c.auth)}" placeholder="https://"></label></div>
   <div class="yn2"><label class="sw2">Tłumaczenie dokumentów<input type="checkbox" name="tr"${c.tr ? ' checked' : ''}><b class="yes">TAK</b><b class="no">NIE</b></label><label class="sw2">Wycena do akcyzy<input type="checkbox" name="ex"${c.ex ? ' checked' : ''}><b class="yes">TAK</b><b class="no">NIE</b></label></div>
   <div class="fg" style="margin-top:12px"><label class="stsel">Dokumenty pojazdu<select name="doc">${D.DOCS.map((t, n) => `<option value="${n}"${n === (+c.doc || 0) ? ' selected' : ''}>${n + 1}. ${esc(t)}</option>`).join('')}</select></label></div></div>
  ${gal('auction', 'auction', 'Zdjęcia z aukcji') + gal('port', 'port_ph', 'Zdjęcia z portu (klient może pobrać)') + gal('appr', 'appr', 'Zdjęcia do wyceny rzeczoznawcy') + gal('docs', 'docs_f', 'Dokumenty do pobrania przez klienta')}
  <div class="cbar">${c.id ? '<button type="button" class="btn ghost sm dng" id="cdel">Usuń auto</button>' : ''}<label class="sw2"${c.id ? '' : ' hidden'}>E-mail do klienta o zmianie statusu<input type="checkbox" name="notify" checked></label><button class="btn red sm" type="submit">${c.id ? 'Zapisz zmiany' : 'Zapisz auto'}</button></div>
  </form>`;
  const f = box.querySelector('form');
  const fillK = () => { const v = f.client.value, x = D.clients.find(y => y.id === v); for (const n of ['first', 'last', 'phone', 'email', 'address', 'zip', 'city']) f['k_' + n].value = x ? x[n] || '' : ''; box.querySelector('#ksend').hidden = v !== '__new'; box.querySelector('#kf').hidden = !v; };
  f.client.onchange = () => { fillK(); dirty = true; };
  box.querySelector('#kf').hidden = !f.client.value;
  f.addEventListener('input', () => { dirty = true; });
  const tone = () => { const t = +f.transport.value, d = +f.doc.value;
    f.transport.dataset.tone = t <= 2 ? 'r' : t <= 4 ? 'y' : 'g'; f.doc.dataset.tone = d <= 1 ? 'r' : d <= 5 ? 'y' : 'g'; };
  f.transport.addEventListener('change', tone); f.doc.addEventListener('change', tone); tone();
  const reopen = (car, keep) => { dirty = false; const ix = D.cars.findIndex(x => x.id === car.id); if (ix < 0) D.cars.unshift(car); else D.cars[ix] = car; st.openCar = car.id;
    // zdjęcia (usuwanie / wgrywanie): przebuduj tylko tę kartę, bez przeładowania listy – ekran nie skacze
    if (keep && c.id === car.id && box.isConnected) { const y = scrollY; const h = box.offsetHeight; box.style.minHeight = h + 'px'; carForm(car, box); scrollTo(0, y); requestAnimationFrame(() => { box.style.minHeight = ''; scrollTo(0, y); }); return; }
    render(); };
  const save = async () => {
    let client = f.client.value, mailR = null;
    const kb = { first: f.k_first.value, last: f.k_last.value, phone: f.k_phone.value, email: f.k_email.value, address: f.k_address.value, zip: f.k_zip.value, city: f.k_city.value };
    if (client === '__new') {
      if (!kb.first.trim() || !kb.email.trim()) { f.k_first.focus(); return toast('Wpisz imię i e-mail klienta.'); }
      const r = await api('clients', { method: 'POST', body: { ...kb, send: f.k_send.checked } }); D.clients.push(r.client); client = r.client.id; mailR = f.k_send.checked ? r : { ...r, smtp: false, mail: `Dzień dobry ${r.client.first}, oto Twój panel klienta JOKER CARS USA. Kliknij link i ustaw własne hasło: ${location.origin}/panel-klienta/aktywuj/?e=${encodeURIComponent(r.client.email)}&k=${r.code} (link ważny 30 dni)` };
    } else if (client) {
      const x = D.clients.find(y => y.id === client);
      if (x && Object.keys(kb).some(n => (x[n] || '') !== kb[n])) { const r = await api('clients/' + client, { method: 'PUT', body: kb }); Object.assign(x, r.client); }
    }
    if (!f.make.value.trim() && !f.vin.value.trim()) { f.make.focus(); return toast('Wpisz markę albo VIN.'); }
    const body = { client, make: f.make.value, model: f.model.value, vin: f.vin.value, buy: f.buy.value, year: f.year.value, engine: f.engine.value, miles: f.miles.value, port: f.port.value,
      transport: +f.transport.value, container: f.container.value, carrier: f.carrier.value, tracking: f.tracking.value, auth: f.auth.value, tr: f.tr.checked, ex: f.ex.checked, doc: +f.doc.value, notify: f.notify.checked };
    let r = c.id ? await api('cars/' + c.id, { method: 'PUT', body }) : await api('cars', { method: 'POST', body });
    if (!c.id) for (const kind of Object.keys(pend)) if (pend[kind].length) { const u = await upload(r.car.id, kind, pend[kind]); if (u) r = u; }
    toast('Zapisano: ' + r.car.title); reopen(r.car); if (mailR) mailBox(mailR);
  };
  f.onsubmit = e => { e.preventDefault(); save().catch(() => {}); };
  curSave = () => save().catch(() => {});
  const kc = box.querySelector('#kcode'); if (kc) kc.onclick = () => ask('Wysłać klientowi nowy kod? Jeśli ma już hasło, przestanie działać.', 'Wyślij kod', async () => { const r = await api(`clients/${c.client}/code`, { method: 'POST' }); Object.assign(D.clients.find(x => x.id === c.client), r.client); mailBox(r); });
  const del = box.querySelector('#cdel'); if (del) del.onclick = () => ask(`Usunąć auto ${c.title || ''} z panelu razem ze zdjęciami? Tego nie da się cofnąć.`, 'Usuń auto', async () => { await api('cars/' + c.id, { method: 'DELETE' }); D.cars = D.cars.filter(x => x.id !== c.id); st.openCar = null; dirty = false; render(); });
  // wgrywanie: kliknięcie albo przeciągnięcie plików z komputera; przy nowym aucie pliki czekają do „Zapisz auto”
  const okFile = (kind, x) => kind === 'docs' || /^image\//.test(x.type);
  const addFiles = async (kind, list) => {
    const all = [...list].filter(x => okFile(kind, x)); if (!all.length) return toast(kind === 'docs' ? 'Brak plików.' : 'To nie są zdjęcia.');
    if (!c.id) { pend[kind].push(...all.map(f => (f._u = /^image\//.test(f.type) ? URL.createObjectURL(f) : '', f))); dirty = true; drawPend(kind); return; }
    const r = await upload(c.id, kind, all); if (r) { toast(`Dodano ${all.length}.`); reopen(r.car, true); }
  };
  // podgląd plików czekających na zapis nowego auta (miniatury, ✕ = wyjmij z kolejki)
  const drawPend = kind => {
    const z = box.querySelector(`[data-dz="${kind}"]`), el = box.querySelector(`[data-pend="${kind}"]`), P = pend[kind];
    el.textContent = P.length ? `Do wgrania po zapisaniu auta: ${P.length} ${kind === 'docs' ? 'plik(ów)' : 'zdjęć'}` : '';
    let g = z.parentNode.querySelector(`.gal2[data-pg="${kind}"]`);
    if (!g) { g = document.createElement('div'); g.className = 'gal2'; g.dataset.pg = kind; z.before(g); const e = z.parentNode.querySelector('p.sub'); if (e && /Brak/.test(e.textContent)) e.remove(); }
    g.innerHTML = P.map((f, n) => `<figure>${f._u ? `<img src="${f._u}" alt="">` : `<span class="doc">📄 ${esc(f.name)}</span>`}<button type="button" data-unp="${n}" aria-label="Usuń z kolejki">✕</button></figure>`).join('');
    g.querySelectorAll('[data-unp]').forEach(b => b.onclick = e => { e.preventDefault(); const [f] = P.splice(+b.dataset.unp, 1); if (f && f._u) URL.revokeObjectURL(f._u); drawPend(kind); });
  };
  box.querySelectorAll('[data-up]').forEach(inp => inp.onchange = () => { addFiles(inp.dataset.up, inp.files); inp.value = ''; });
  box.querySelectorAll('[data-dz]').forEach(z => {
    ['dragenter', 'dragover'].forEach(ev => z.addEventListener(ev, e => { if (![...(e.dataTransfer.types || [])].includes('Files')) return; e.preventDefault(); z.classList.add('on'); }));
    ['dragleave', 'drop'].forEach(ev => z.addEventListener(ev, () => z.classList.remove('on')));
    z.addEventListener('drop', e => { e.preventDefault(); addFiles(z.dataset.dz, e.dataTransfer.files); });
  });
  box.querySelectorAll('[data-addl]').forEach(b => b.onclick = async () => { const v = box.querySelector(`[data-lnk="${b.dataset.addl}"]`).value; const r = await api(`cars/${c.id}/links/${b.dataset.addl}`, { method: 'POST', body: { urls: v } }); reopen(r.car); });
  // usuwanie: ✕ = jeden plik od razu; zaznaczone / wszystkie = z pytaniem „n/razem”
  const delMany = (kind, idx) => { if (!idx.length) return; const tot = (c[KEYS[kind]] || []).length, what = kind === 'docs' ? 'plików' : 'zdjęć';
    const go = async () => { const r = await api(`cars/${c.id}/files/${kind}/usun`, { method: 'POST', body: { idx } }); toast(`Usunięto ${r.removed}.`); reopen(r.car, true); };
    if (idx.length === 1) return go(); ask(`Czy na pewno usunąć ${idx.length}/${tot} ${what}?`, 'Usuń', go); };
  box.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { const [kind, n] = b.dataset.del.split(':'); delMany(kind, [+n]); });
  box.querySelectorAll('[data-st]').forEach(T => { const kind = T.dataset.st, picks = () => [...box.querySelectorAll(`[data-pick="${kind}"]`)], sel = () => picks().filter(x => x.checked).map(x => +x.value);
    const upd = () => { const k = sel().length, b = T.querySelector('[data-delsel]'); b.disabled = !k; b.textContent = `Usuń zaznaczone (${k})`; T.querySelector('[data-selall]').textContent = k && k === picks().length ? 'Odznacz wszystkie' : 'Zaznacz wszystkie'; picks().forEach(x => x.closest('figure').classList.toggle('picked', x.checked)); };
    picks().forEach(x => x.onchange = upd);
    T.querySelector('[data-selall]').onclick = () => { const all = sel().length !== picks().length; picks().forEach(x => x.checked = all); upd(); };
    T.querySelector('[data-delsel]').onclick = () => delMany(kind, sel());
    T.querySelector('[data-delall]').onclick = () => delMany(kind, picks().map(x => +x.value)); });
}
async function upload(id, kind, all) {
  let r; for (let n = 0; n < all.length; n += 8) { const fd = window.jcForm ? await window.jcForm(all.slice(n, n + 8)) : (() => { const d = new FormData(); all.slice(n, n + 8).forEach(x => d.append('files', x)); return d; })(); toast(`Wgrywam ${Math.min(n + 8, all.length)} / ${all.length}…`); r = await api(`cars/${id}/files/${kind}`, { method: 'POST', body: fd }); }
  return r;
}
function clientsView() {
  const q = (st.cq || '').toLowerCase();
  const list = D.clients.filter(c => !q || `${c.first} ${c.last} ${c.email} ${c.phone} ${c.address} ${c.zip} ${c.city}`.toLowerCase().includes(q));
  const cars = id => (D.cars || []).filter(x => x.client === id);
  const m = pshell(`<div class="row"><h1>Klienci</h1><button class="btn red sm" id="add">+ Dodaj klienta</button></div>
  <p class="sub">Klient loguje się na /panel-klienta/ e-mailem i kodem z maila, potem ustawia własne hasło (nie wygasa). Auto dodajesz w zakładce „Auta klientów”.</p>
  <div class="flt"><input type="search" id="cq" placeholder="Szukaj klienta…" value="${esc(st.cq || '')}"></div>
  <table class="tb"><thead><tr><th>Klient</th><th class="hm">Telefon / adres</th><th class="hm">Kod pocztowy</th><th class="hm">Miejscowość</th><th>Auta</th><th>Konto</th><th></th></tr></thead><tbody>
  ${list.map(c => `<tr><td><b>${esc(c.first)} ${esc(c.last)}</b><div class="sub" style="font-size:13px;margin:0">${esc(c.email)}</div></td><td class="hm">${esc(c.phone)}<div class="sub" style="font-size:13px;margin:0">${esc(c.address)}</div></td><td class="hm" style="white-space:nowrap">${esc(c.zip) || '–'}</td><td class="hm">${esc(c.city) || '–'}</td>
  <td>${cars(c.id).map(x => `<a class="tt" href="#" data-car="${x.id}" style="display:block;font-weight:600">${esc(x.title)}${x.vin ? ' · ' + esc(x.vin) : ''}</a>`).join('') || '—'}</td>
  <td>${c.active ? '<span class="badge b-publish">Aktywne</span>' : `<span class="badge b-draft">Czeka na 1. logowanie</span>`}</td>
  <td><div class="act"><button data-code="${c.id}">Wyślij nowy kod</button><button data-ed="${c.id}">Edytuj</button><button class="dng" data-rm="${c.id}">Usuń</button></div></td></tr>`).join('') || '<tr><td colspan="7" class="empty">Brak klientów.</td></tr>'}</tbody></table>`);
  m.querySelector('#add').onclick = () => addClient(() => clientsView());
  const ci = m.querySelector('#cq'); ci.oninput = () => { st.cq = ci.value; clientsView(); const n = $('#cq'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); };
  m.querySelectorAll('[data-car]').forEach(b => b.onclick = e => { e.preventDefault(); st.openCar = +b.dataset.car; st.pq = ''; pview = 'auta'; render(); });
  m.querySelectorAll('[data-code]').forEach(b => b.onclick = () => ask('Wysłać nowy kod? Dotychczasowe hasło klienta przestanie działać.', 'Wyślij kod', async () => { const r = await api(`clients/${b.dataset.code}/code`, { method: 'POST' }); Object.assign(D.clients.find(c => c.id === r.client.id), r.client); mailBox(r); clientsView(); }));
  m.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => ask('Usunąć klienta?', 'Usuń', async () => { await api('clients/' + b.dataset.rm, { method: 'DELETE' }); D.clients = D.clients.filter(c => c.id !== b.dataset.rm); clientsView(); }));
  m.querySelectorAll('[data-ed]').forEach(b => b.onclick = () => { const c = D.clients.find(x => x.id === b.dataset.ed);
    const md = modal(`<h2 class="h2" style="font-size:24px">Edytuj klienta</h2><form class="fg" id="ec" style="margin-top:16px"><label>Imię<input name="first" value="${esc(c.first)}"></label><label>Nazwisko<input name="last" value="${esc(c.last)}"></label><label>E-mail<input name="email" type="email" value="${esc(c.email)}"></label><label>Telefon<input name="phone" value="${esc(c.phone)}"></label><label style="grid-column:1/-1">Adres<input name="address" value="${esc(c.address)}"></label><label>Kod pocztowy<input name="zip" value="${esc(c.zip)}"></label><label>Miejscowość<input name="city" value="${esc(c.city)}"></label><div class="row" style="grid-column:1/-1"><button class="btn ghost sm" type="button" data-x>Anuluj</button><button class="btn red sm">Zapisz</button></div></form>`);
    md.querySelector('#ec').onsubmit = async e => { e.preventDefault(); const f = e.target; const r = await api('clients/' + c.id, { method: 'PUT', body: { first: f.first.value, last: f.last.value, email: f.email.value, phone: f.phone.value, address: f.address.value, zip: f.zip.value, city: f.city.value } }); Object.assign(c, r.client); mod.innerHTML = ''; clientsView(); }; });
}

/* ---------- zapytania ---------- */
function miniCal(R, q) {
  const B = R.blocks.filter(b => b.item === q.item), d0 = q.from.slice(0, 10), d1 = q.to.endsWith('T00:00') ? addDay(q.to.slice(0, 10), -1) : q.to.slice(0, 10);
  const clash = B.filter(b => q.from < b.to && q.to > b.from), months = [];
  for (let m = new Date(d0.slice(0, 7) + '-01T12:00'); ymd(m).slice(0, 7) <= d1.slice(0, 7) && months.length < 3; m.setMonth(m.getMonth() + 1)) months.push(new Date(m));
  const hrs = Math.round((new Date(q.to) - new Date(q.from)) / 36e5), dl = hrs >= 24 ? `${Math.floor(hrs / 24)} ${Math.floor(hrs / 24) === 1 ? 'doba' : 'doby'}${hrs % 24 ? ` ${hrs % 24} h` : ''}` : `${hrs} h`;
  return `<div class="mcal"><div class="mc-h"><b>${esc(R.items[q.item] || q.item)}</b><span>${plT(q.from)} → ${plT(q.to)} · ${dl}</span>
  <em class="${clash.length ? 'bad' : 'ok'}">${clash.length ? '✗ Koliduje z zajętym terminem' + (clash[0].note ? ': ' + esc(clash[0].note) : '') : '✓ Termin wolny w terminarzu'}</em></div>
  ${months.map(m => { const y = m.getFullYear(), mo = m.getMonth(), first = (new Date(y, mo, 1).getDay() + 6) % 7, n = new Date(y, mo + 1, 0).getDate(); let c = '';
    for (let i = 0; i < first; i++) c += '<span></span>';
    for (let i = 1; i <= n; i++) { const d = `${y}-${pad2(mo + 1)}-${pad2(i)}`, ds = d + 'T00:00', de = addDay(d, 1) + 'T00:00', busy = B.some(b => b.from < de && b.to > ds), inR = d >= d0 && d <= d1;
      const a = q.from > ds ? q.from : ds, z = q.to < de ? q.to : de, hit = inR && B.some(b => a < b.to && z > b.from);
      c += `<span title="${busy ? 'Tego dnia jest zajęty termin' : ''}" class="${inR ? (hit ? 'mx' : 'mr' + (busy ? ' mp' : '')) : busy ? 'mb' : ''}${d === d0 || d === d1 ? ' me' : ''}">${i}</span>`; }
    return `<div class="mc-m"><b>${MONTHS[mo]} ${y}</b><div class="mc-g">${['Pn', 'Wt', 'Śr', 'Cz', 'Pt', 'So', 'Nd'].map(x => `<i>${x}</i>`).join('')}${c}</div></div>`; }).join('')}
  <div class="mc-l"><span><i class="mr"></i>termin klienta</span><span><i class="mb"></i>zajęte</span><span><i class="mpk"></i>dzień częściowo zajęty, godziny wolne</span><span><i class="mx"></i>kolizja</span></div></div>`;
}
async function leadsView() {
  const r = await api('leads'); const L = r.leads, R = L.some(l => l.rent) ? await api('rent') : null;
  D.leadsNew = L.filter(l => l.status === 'nowe').length; st.leadsSig = r.leads.length + ':' + (L[0] ? L[0].id : 0);
  const m = shell(`<div class="row"><h1>Zapytania</h1><button class="btn ghost sm" id="csv">Eksport CSV (Excel)</button></div><p class="sub">Wszystkie formularze ze strony: wycena, kontakt, rezerwacje lawety i busa, zapytania o auta.</p>
  <div class="list">${L.map(l => `<details class="car" data-id="${l.id}"><summary><span><b>${esc(l.form)}${l.rent && R && !l.form.includes(R.items[l.rent.item]) ? ' – ' + esc(R.items[l.rent.item]) : ''}</b><br><span class="vin">${new Date(l.at).toLocaleString('pl-PL')} · ${esc((l.fields.find(f => /imi|nazw/i.test(f[0])) || [, ''])[1])} ${esc((l.fields.find(f => /tel/i.test(f[0])) || [, ''])[1])}</span></span><span class="badge ${l.status === 'nowe' ? 'b-draft' : l.status === 'w toku' ? 'b-publish' : 'b-trash'}">${esc(l.status)}</span></summary>
  <div class="ed"><div class="lead-w"><div class="lead-f">${l.fields.map(f => `<span>${esc(f[0])}</span><b style="font-weight:600;white-space:pre-wrap">${/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f[1]) ? `<a href="mailto:${esc(f[1])}" style="color:#8FB4FF">${esc(f[1])}</a>` : /^\+?[\d\s-]{9,}$/.test(f[1]) ? `<a href="tel:${esc(f[1].replace(/\s/g, ''))}" style="color:#8FB4FF">${esc(f[1])}</a>` : esc(f[1])}</b>`).join('')}<span>Strona</span><b style="font-weight:600">${esc(l.page)}</b></div>${l.rent && R ? miniCal(R, l.rent) : ''}</div>
  <div class="fg"><label>Status<select data-ls="${l.id}">${['nowe', 'w toku', 'zamknięte'].map(s => `<option${s === l.status ? ' selected' : ''}>${s}</option>`).join('')}</select></label><label>Notatka<input data-ln="${l.id}" value="${esc(l.note)}"></label></div>
  <div class="row">${l.rent ? `<button class="btn red sm" data-lr="${l.id}">Zablokuj ten termin w terminarzu</button>` : '<span></span>'}<button class="btn ghost sm" data-ld="${l.id}">Usuń</button></div></div></details>`).join('') || '<div class="empty card">Brak zapytań.</div>'}</div>`);
  const put = async (id, b) => { await api('leads/' + id, { method: 'PUT', body: b }); const x = L.find(l => l.id === id); Object.assign(x, b); D.leadsNew = L.filter(l => l.status === 'nowe').length; };
  m.querySelectorAll('[data-ls]').forEach(s => s.onchange = async () => { await put(+s.dataset.ls, { status: s.value }); toast('Zapisano.'); leadsView(); });
  m.querySelectorAll('[data-ln]').forEach(s => s.onchange = async () => { await put(+s.dataset.ln, { note: s.value }); toast('Notatka zapisana.'); });
  m.querySelectorAll('[data-lr]').forEach(b => b.onclick = async () => { const l = L.find(x => x.id === +b.dataset.lr), R = await api('rent');
    const who = [(l.fields.find(f => /imi|nazw/i.test(f[0])) || [, ''])[1], (l.fields.find(f => /tel/i.test(f[0])) || [, ''])[1]].filter(Boolean).join(', ');
    rentForm(R, { item: l.rent.item, from: l.rent.from, to: l.rent.to, note: who, lead: l.id, day: l.rent.from.slice(0, 10) }, async () => { if (l.status === 'nowe') await put(l.id, { status: 'w toku' }); leadsView(); }); });
  m.querySelectorAll('[data-ld]').forEach(b => b.onclick = () => ask('Usunąć zapytanie?', 'Usuń', async () => { await api('leads/' + b.dataset.ld, { method: 'DELETE' }); leadsView(); }));
  m.querySelector('#csv').onclick = () => { const q = v => '"' + String(v ?? '').replace(/"/g, '""') + '"'; const rows = [['Data', 'Formularz', 'Status', 'Notatka', 'Strona', 'Dane'].map(q).join(';'), ...L.map(l => [new Date(l.at).toLocaleString('pl-PL'), l.form, l.status, l.note, l.page, l.fields.map(f => f[0] + ': ' + f[1]).join(' | ')].map(q).join(';'))];
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + rows.join('\n')], { type: 'text/csv' })); a.download = 'zapytania-jokercarsusa.csv'; a.click(); };
}

/* ---------- terminarz wypożyczalni (laweta, bus) ---------- */
const pad2 = n => String(n).padStart(2, '0');
const ymd = d => d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
const addDay = (s, n) => { const d = new Date(s + 'T12:00'); d.setDate(d.getDate() + n); return ymd(d); };
const plD = s => s.slice(8, 10) + '.' + s.slice(5, 7) + '.' + s.slice(0, 4);
const plT = s => plD(s.slice(0, 10)) + ' ' + s.slice(11, 16);
const MONTHS = ['Styczeń', 'Luty', 'Marzec', 'Kwiecień', 'Maj', 'Czerwiec', 'Lipiec', 'Sierpień', 'Wrzesień', 'Październik', 'Listopad', 'Grudzień'];
const rentSt = { item: 'laweta', m: (() => { const d = new Date(); d.setDate(1); return d; })() };
function rentPart(b, d) { // fragment terminu przypadający na dzień d
  const a = b.from > d + 'T00:00' ? b.from.slice(11, 16) : '00:00', z = b.to < addDay(d, 1) + 'T00:00' ? b.to.slice(11, 16) : '24:00';
  return a === '00:00' && z === '24:00' ? 'cały dzień' : `${a}–${z}`;
}
function rentForm(R, b, done) {
  const x = b || {}, whole = !x.from || (x.from.endsWith('T00:00') && x.to.endsWith('T00:00'));
  const d1 = x.from ? x.from.slice(0, 10) : x.day, d2 = x.to ? (whole ? addDay(x.to.slice(0, 10), -1) : x.to.slice(0, 10)) : x.day;
  const md = modal(`<h2 class="h2" style="font-size:24px">${x.id ? 'Edytuj termin' : 'Zablokuj termin'}</h2><p class="sub">Zajęty termin będzie niedostępny w kalendarzu na stronie.</p>
  <form class="fg" id="rf" style="margin-top:12px"><label style="grid-column:1/-1">Pojazd<select name="item">${Object.entries(R.items).map(([k, v]) => `<option value="${k}"${k === (x.item || rentSt.item) ? ' selected' : ''}>${esc(v)}</option>`).join('')}</select></label>
  <label class="sw2" style="grid-column:1/-1">Całe dni (bez godzin)<input type="checkbox" name="whole"${whole ? ' checked' : ''} style="width:22px;height:22px"></label>
  <label>Od – dzień<input type="date" name="d1" value="${esc(d1)}" required></label><label data-h>Od – godzina<input type="time" name="t1" value="${esc(x.from && !whole ? x.from.slice(11, 16) : '08:00')}" step="1800"></label>
  <label>Do – dzień<input type="date" name="d2" value="${esc(d2)}" required></label><label data-h>Do – godzina<input type="time" name="t2" value="${esc(x.to && !whole ? x.to.slice(11, 16) : '18:00')}" step="1800"></label>
  <label style="grid-column:1/-1">Notatka (widzi tylko biuro)<input name="note" value="${esc(x.note || '')}" placeholder="np. Jan Kowalski, 600 000 000, zaliczka"></label>
  <div class="row" style="grid-column:1/-1">${x.id ? '<button class="btn ghost sm" type="button" data-del>Usuń termin</button>' : '<button class="btn ghost sm" type="button" data-x>Anuluj</button>'}<button class="btn red sm">Zapisz</button></div></form>`);
  const f = md.querySelector('#rf'), tog = () => f.querySelectorAll('[data-h]').forEach(l => l.style.display = f.whole.checked ? 'none' : '');
  f.whole.onchange = tog; tog();
  f.d1.onchange = () => { if (!f.d2.value || f.d2.value < f.d1.value) f.d2.value = f.d1.value; };
  f.onsubmit = async e => { e.preventDefault();
    const body = { item: f.item.value, note: f.note.value, lead: x.lead,
      from: f.d1.value + 'T' + (f.whole.checked ? '00:00' : f.t1.value), to: f.whole.checked ? addDay(f.d2.value, 1) + 'T00:00' : f.d2.value + 'T' + f.t2.value };
    const r = await api(x.id ? 'rent/' + x.id : 'rent', { method: x.id ? 'PUT' : 'POST', body });
    mod.innerHTML = ''; toast(r.clash ? 'Zapisano. Uwaga: ten termin nachodzi na inny zajęty termin.' : 'Zapisano termin.'); rentSt.item = body.item; done && done(); };
  const del = md.querySelector('[data-del]'); if (del) del.onclick = () => ask('Usunąć ten termin? Znów będzie wolny na stronie.', 'Usuń', async () => { await api('rent/' + x.id, { method: 'DELETE' }); toast('Usunięto.'); done && done(); });
}
async function rentView() {
  const R = await api('rent'), it = rentSt.item, m = rentSt.m, y = m.getFullYear(), mo = m.getMonth(), today = ymd(new Date());
  const B = R.blocks.filter(b => b.item === it), first = (new Date(y, mo, 1).getDay() + 6) % 7, days = new Date(y, mo + 1, 0).getDate();
  let cells = ''; for (let i = 0; i < first; i++) cells += '<div class="tc tc-x"></div>';
  for (let i = 1; i <= days; i++) {
    const d = `${y}-${pad2(mo + 1)}-${pad2(i)}`, list = B.filter(b => b.from < addDay(d, 1) + 'T00:00' && b.to > d + 'T00:00');
    cells += `<div class="tc${d < today ? ' tc-p' : ''}${d === today ? ' tc-t' : ''}${list.length ? ' tc-b' : ''}" data-day="${d}"><span class="tn">${i}</span>${list.map(b => `<button class="tchip" data-rb="${b.id}" title="${esc(b.note || '')}">${rentPart(b, d)}${b.note ? ' · ' + esc(b.note) : ''}</button>`).join('')}</div>`;
  }
  const up = B.filter(b => b.to > today + 'T00:00');
  const main = shell(`<div class="row"><h1>Terminarz lawety i busa</h1><button class="btn red sm" id="radd">+ Zablokuj termin</button></div>
  <p class="sub">Zaznaczone tu terminy są niedostępne w kalendarzu na stronie <a href="/wypozyczalnia/#rezerwacja" target="_blank" style="color:#8FB4FF">Wypożyczalnia</a>. Kliknij dzień, aby go zablokować, albo wpis, aby go zmienić. Zapytania klientów przychodzą do zakładki Zapytania.</p>
  <div class="ptabs">${Object.entries(R.items).map(([k, v]) => `<button data-ri="${k}" aria-pressed="${k === it}">${esc(v)} <span>${R.blocks.filter(b => b.item === k && b.to > today + 'T00:00').length}</span></button>`).join('')}</div>
  <div class="card tcal"><div class="row" style="margin:0 0 12px"><button class="btn ghost sm" data-mm="-1" aria-label="Poprzedni miesiąc">‹</button><b style="font:800 20px Montserrat,sans-serif">${MONTHS[mo]} ${y}</b><button class="btn ghost sm" data-mm="1" aria-label="Następny miesiąc">›</button></div>
  <div class="tg">${['Pn', 'Wt', 'Śr', 'Cz', 'Pt', 'So', 'Nd'].map(x => `<i>${x}</i>`).join('')}${cells}</div></div>
  <h2 style="font:800 20px Montserrat,sans-serif;margin:24px 0 10px">Nadchodzące zajęte terminy – ${esc(R.items[it])}</h2>
  <table class="tb"><tbody>${up.map(b => `<tr><td><b>${plT(b.from)} → ${b.to.endsWith('T00:00') ? plD(addDay(b.to.slice(0, 10), -1)) + ' (koniec dnia)' : plT(b.to)}</b></td><td>${esc(b.note || '')}</td><td style="text-align:right"><button class="btn ghost sm" data-rb="${b.id}">Edytuj</button></td></tr>`).join('') || '<tr><td class="sub">Brak zajętych terminów – wszystkie dni są wolne.</td></tr>'}</tbody></table>`);
  main.querySelectorAll('[data-ri]').forEach(b => b.onclick = () => { rentSt.item = b.dataset.ri; rentView(); });
  main.querySelectorAll('[data-mm]').forEach(b => b.onclick = () => { rentSt.m = new Date(y, mo + +b.dataset.mm, 1); rentView(); });
  main.querySelector('#radd').onclick = () => rentForm(R, { day: today }, rentView);
  main.querySelectorAll('[data-day]').forEach(c => c.onclick = e => { const rb = e.target.closest('[data-rb]'); if (rb) return; rentForm(R, { day: c.dataset.day }, rentView); });
  main.querySelectorAll('[data-rb]').forEach(b => b.onclick = e => { e.stopPropagation(); rentForm(R, R.blocks.find(x => x.id === +b.dataset.rb), rentView); });
}

/* ---------- strony i treści ---------- */
function pagesView() {
  const m = shell(`<h1>Strony i treści</h1><p class="sub">Kliknij „Edytuj na stronie”: otworzy się strona, na której klikasz w tekst i piszesz – jak w Wordzie. Zapis przyciskiem na żółtym pasku. Poniżej tytuły i opisy dla Google.</p>
  <table class="tb"><thead><tr><th>Strona</th><th>Tytuł i opis w Google</th><th></th></tr></thead><tbody>${D.pages.map(p => `<tr><td><b>${esc(p.title)}</b><div class="sub" style="font-size:13px;margin:0">${esc(p.path)}</div></td>
  <td><input class="inp" style="width:100%" data-t="${esc(p.path)}" value="${esc(p.title)}" aria-label="Tytuł"><textarea class="inp" style="width:100%;height:64px;margin-top:6px;padding:8px" data-d="${esc(p.path)}" aria-label="Opis">${esc(p.desc)}</textarea></td>
  <td style="white-space:nowrap"><a class="btn red sm" href="${esc(p.path)}?edytuj=1" target="_blank">✎ Edytuj na stronie</a><div class="act" style="margin-top:8px"><button data-sv="${esc(p.path)}">Zapisz tytuł i opis</button><button data-h="${esc(p.path)}">Historia</button></div></td></tr>`).join('')}</tbody></table>
  <p class="sub" style="margin-top:14px">Oferta aut i karty aut tworzą się same z ogłoszeń. Menu, stopka i dane kontaktowe: zakładka Ustawienia.</p>`);
  m.querySelectorAll('[data-sv]').forEach(b => b.onclick = async () => { const p = b.dataset.sv, t = m.querySelector(`[data-t="${CSS.escape(p)}"]`).value, d = m.querySelector(`[data-d="${CSS.escape(p)}"]`).value; await api('pages', { method: 'PUT', body: { path: p, title: t, desc: d } }); Object.assign(D.pages.find(x => x.path === p), { title: t, desc: d }); toast('Zapisano.'); });
  m.querySelectorAll('[data-h]').forEach(b => b.onclick = async () => { const r = await api('history?path=' + encodeURIComponent(b.dataset.h));
    const md = modal(`<h2 class="h2" style="font-size:24px">Historia: ${esc(b.dataset.h)}</h2><p class="sub">Wersje sprzed zapisu. Przywrócenie podmienia treść strony.</p><div class="list">${r.history.map(h => `<div class="row card" style="margin-top:0;padding:12px 16px"><span>${new Date(h.at).toLocaleString('pl-PL')}</span><button class="btn ghost sm" data-rs="${esc(h.at)}">Przywróć</button></div>`).join('') || '<p class="sub">Brak zapisanych wersji.</p>'}</div><button class="btn red sm" data-x style="margin-top:14px">Zamknij</button>`);
    md.querySelectorAll('[data-rs]').forEach(x => x.onclick = async () => { await api('history/restore', { method: 'POST', body: { path: b.dataset.h, at: x.dataset.rs } }); mod.innerHTML = ''; toast('Przywrócono wersję.'); }); });
}

/* ---------- ustawienia ---------- */
function settingsView() {
  const s = D.settings;
  const F = [['phone', 'Telefon (nagłówek, stopka, przyciski)'], ['email', 'E-mail w stopce'], ['whatsapp', 'WhatsApp (numer, np. 48697452600)'], ['address', 'Adres'], ['city', 'Kod i miasto'], ['hours', 'Godziny otwarcia'], ['hoursNote', 'Dopisek do godzin'],
    ['facebook', 'Facebook (link)'], ['instagram', 'Instagram (link)'], ['rentPhone', 'Telefon Joker Rent'], ['rating', 'Ocena Google (zapas, gdy brak klucza Google)'], ['footerAbout', 'Tekst w stopce pod logo']];
  const m = shell(`<h1>Ustawienia</h1><p class="sub">Dane w nagłówku, stopce, karcie auta i mailach. Zmiana działa na całej stronie od razu.</p>
  <form class="card" id="sf"><div class="fg">${F.map(([k, l]) => `<label>${l}<input name="${k}" value="${esc(s[k])}"></label>`).join('')}</div>
  <p class="sub" style="margin-top:14px">E-maile: ${D.smtp ? '<b style="color:var(--gr)">SMTP działa</b>' : '<b style="color:var(--y)">SMTP nieustawiony</b> – formularze zapisują się w Zapytaniach, ale maile nie wychodzą (ustaw SMTP_* w pliku .env na serwerze).'}</p>
  <div class="row" style="margin-top:14px"><span></span><button class="btn red sm">Zapisz ustawienia</button></div></form>
  <div class="card" id="gcard"><h3 style="font:800 18px Montserrat,sans-serif">Ocena i opinie Google</h3><p class="sub" id="gst">Sprawdzam…</p><div class="row" style="margin-top:10px;justify-content:flex-start"><button type="button" class="btn ghost sm" id="grf">Odśwież teraz z Google</button></div></div>
  <div class="card"><h3 style="font:800 18px Montserrat,sans-serif">Test poczty</h3><p class="sub">Wysyła testowego maila przez skrzynkę z ustawień serwera (SMTP). Sprawdź skrzynkę odbiorczą, a także folder SPAM.</p>
  <div class="row" style="margin-top:10px;justify-content:flex-start;gap:10px;flex-wrap:wrap"><input class="inp" id="mt" type="email" placeholder="adres odbiorcy (puste = MAIL_TO)" style="flex:1 1 280px"><button class="btn ghost sm" id="mtb">Wyślij testowy e-mail</button></div><p class="sub" id="mtr" style="margin-top:10px"></p></div>`);
  m.querySelector('#mtb').onclick = async () => { const o = m.querySelector('#mtr'); o.textContent = 'Wysyłam…'; const r = await api('mail-test', { method: 'POST', body: { to: m.querySelector('#mt').value } });
    o.innerHTML = r.sent ? `<b style="color:var(--gr)">✓ Wysłano</b> z ${esc(r.from)} na ${esc(r.to)}. Sprawdź skrzynkę (i SPAM).` : `<b style="color:#FF8A86">✗ Nie wysłano:</b> ${esc(r.error)}`; };
  const gShow = g => { const t = g.at ? new Date(g.at).toLocaleString('pl-PL') : '—';
    m.querySelector('#gst').innerHTML = !g.key ? 'Brak klucza: dodaj zmienną <b>GOOGLE_PLACES_KEY</b> w aplikacji Node.js. Do tego czasu strona pokazuje ocenę z pola wyżej i stałe opinie.'
      : g.error && !g.rating ? `<b style="color:var(--r)">Błąd Google:</b> ${esc(g.error)}`
      : `<b style="color:var(--gr)">✓ Połączone</b>${g.name ? ' – ' + esc(g.name) : ''}: ocena <b>${String(g.rating).replace('.', ',')}</b> (${g.count} opinii), zapisanych opinii na stronie: ${g.reviews}. Ostatnie pobranie: ${t}.${g.error ? ` <span style="color:var(--r)">Ostatni błąd: ${esc(g.error)}</span>` : ''}`; };
  api('google').then(gShow).catch(() => {});
  m.querySelector('#grf').onclick = async () => { m.querySelector('#gst').textContent = 'Pobieram…'; try { gShow(await api('google-refresh', { method: 'POST', body: {} })); } catch (e) { m.querySelector('#gst').textContent = e.message; } };
  m.querySelector('#sf').onsubmit = async e => { e.preventDefault(); const b = {}; F.forEach(([k]) => b[k] = e.target[k].value); const r = await api('settings', { method: 'PUT', body: b }); D.settings = r.settings; toast('Zapisano ustawienia.'); };
}

/* ---------- samoodświeżanie: licznik zapytań, nowe zapytania, zmiany aut (np. zdjęcia od klienta) ---------- */
const busy = () => dirty || document.querySelector('.modal, dialog[open]') || (document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName));
function setBadge(n) {
  const b = document.querySelector('.side [data-v=zapytania]'); if (!b) return;
  let c = b.querySelector('.cnt'); if (!n) { if (c) c.remove(); return; }
  if (!c) { c = document.createElement('span'); c.className = 'cnt'; b.appendChild(c); } c.textContent = n;
}
async function pulse() {
  if (!D || document.hidden) return;
  let r; try { r = await api('pulse'); } catch (e) { return; }
  D.leadsNew = r.leadsNew; setBadge(r.leadsNew);
  if (busy()) return;
  if (mode === 'www' && view === 'zapytania' && st.leadsSig && r.leadsSig !== st.leadsSig && !document.querySelector('details.car[open]')) leadsView();
  if (mode === 'panel' && pview === 'auta' && st.carsSig && r.carsSig !== st.carsSig) {
    const c = await api('cars').catch(() => null); if (c && !busy() && !document.querySelector('details.pc[open]')) { const y = scrollY; D.cars = c.cars; carsView(); setTimeout(() => scrollTo(0, y), 30); } }
  st.carsSig = r.carsSig;
}
setInterval(pulse, 20000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) pulse(); });
window.addEventListener('focus', pulse);
window.jcPulse = pulse;
// telefon: pasek „Zapisz” przyklejony do dołu tylko dla formularza, który jest teraz na ekranie
let fxT = 0;
const fxBar = () => { fxT = 0; const mob = matchMedia('(max-width:700px)').matches, mid = innerHeight / 2; let best = null;
  document.querySelectorAll('form.cf').forEach(f => { const r = f.getBoundingClientRect(); if (mob && r.top < mid && r.bottom > mid) best = f; });
  document.querySelectorAll('form.cf .cbar').forEach(b => b.classList.toggle('fx', !!best && b.closest('form') === best)); };
['scroll', 'resize'].forEach(ev => addEventListener(ev, () => { if (!fxT) fxT = requestAnimationFrame(fxBar); }, { passive: true }));
new MutationObserver(() => { if (!fxT) fxT = requestAnimationFrame(fxBar); }).observe(document.getElementById('app'), { childList: true, subtree: true });
// podgląd zdjęć w karcie auta: w tym samym oknie, strzałki / klawiatura / przesuwanie palcem
document.addEventListener('click', e => {
  const a = e.target.closest('.gal2 figure > a'); if (!a || !a.querySelector('img') || e.ctrlKey || e.metaKey) return;
  e.preventDefault();
  const L = [...a.closest('.gal2').querySelectorAll('figure > a')].filter(x => x.querySelector('img')).map(x => x.href); let k = L.indexOf(a.href);
  const b = document.createElement('div'); b.className = 'alb'; b.setAttribute('role', 'dialog'); b.setAttribute('aria-modal', 'true');
  b.innerHTML = '<img alt=""><button class="albn albp" type="button" aria-label="Poprzednie">‹</button><button class="albn albx" type="button" aria-label="Następne">›</button><span class="albc"></span><a class="albd" target="_blank" rel="noopener">Otwórz oryginał ↗</a><button class="albz" type="button" aria-label="Zamknij">✕</button>';
  const im = b.querySelector('img'), cn = b.querySelector('.albc'), od = b.querySelector('.albd');
  const show = n => { k = (n + L.length) % L.length; im.src = L[k]; od.href = L[k]; cn.textContent = (k + 1) + ' / ' + L.length; };
  const close = () => { b.remove(); removeEventListener('keydown', key, true); };
  const key = ev => { if (ev.key === 'ArrowRight') show(k + 1); else if (ev.key === 'ArrowLeft') show(k - 1); else if (ev.key === 'Escape') { ev.stopPropagation(); close(); } };
  b.onclick = ev => { if (ev.target.closest('.albd')) return; if (ev.target.closest('.albp')) return show(k - 1); if (ev.target.closest('.albx') || ev.target === im) return show(k + 1); close(); };
  let x0 = null; b.addEventListener('touchstart', ev => { x0 = ev.touches[0].clientX; }, { passive: true });
  b.addEventListener('touchend', ev => { if (x0 == null) return; const d = ev.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(d) > 40) show(k + (d < 0 ? 1 : -1)); });
  if (L.length < 2) b.querySelectorAll('.albn').forEach(x => x.hidden = true);
  addEventListener('keydown', key, true); show(k); document.body.append(b);
});
// upuszczenie pliku obok strefy nie otwiera go w przeglądarce
['dragover', 'drop'].forEach(ev => addEventListener(ev, e => { if (e.dataTransfer && [...(e.dataTransfer.types || [])].includes('Files') && !e.target.closest('[data-dz]')) e.preventDefault(); }));

boot();
})();
