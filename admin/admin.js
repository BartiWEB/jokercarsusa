/* Panel admina JOKER CARS USA – interfejs (dane przez /admin/api/*) */
(function () {
const $ = s => document.querySelector(s), app = $('#app'), who = $('#who'), mod = $('#mod');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = n => n === '' || n == null || isNaN(+n) ? '' : Number(n).toLocaleString('pl-PL');
let curSave = null;
document.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's' && view === 'edytor' && curSave) { e.preventDefault(); curSave(); } });
let D = null, view = 'ogloszenia', st = { status: 'all', q: '', cond: '', cat: '', type: '', make: '', model: '', page: 1, sel: new Set() }, dirty = false;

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
function loginView() {
  who.innerHTML = '';
  app.innerHTML = `<section class="login"><div class="bg"><img src="/assets/laweta.jpg" alt=""></div><div class="lcard"><h1>Panel admina</h1><p>Logowanie dla biura JOKER CARS USA.</p>
  <form id="lf"><label>Hasło<input type="password" name="p" autocomplete="current-password" required autofocus></label><div class="err" id="le" role="alert"></div><button class="btn red" type="submit">Zaloguj się</button></form></div></section>`;
  $('#lf').onsubmit = async e => { e.preventDefault(); try { await api('login', { method: 'POST', body: { password: e.target.p.value } }); await boot(); } catch (er) { $('#le').textContent = er.message === 'login' ? '' : er.message; } };
}
async function boot() { try { D = await api('bootstrap'); } catch (e) { D = null; } render(); }

function shell(inner) {
  who.innerHTML = `<div><span class="nm">Joker Cars</span><small class="nm">Administrator</small></div><div class="av" aria-hidden="true">JC</div><button class="btn ghost sm" id="out">Wyloguj</button>`;
  $('#out').onclick = async () => { await api('logout', { method: 'POST' }).catch(() => {}); D = null; render(); };
  const items = [['ogloszenia', 'Ogłoszenia'], ['slowniki', 'Słowniki'], ['klienci', 'Klienci'], ['zapytania', 'Zapytania', D.leadsNew], ['strony', 'Strony i treści'], ['ustawienia', 'Ustawienia']];
  app.innerHTML = `<div class="ad"><nav class="side" aria-label="Panel">${items.map(([k, t, n]) => `<button data-v="${k}" aria-current="${view === k || (view === 'edytor' && k === 'ogloszenia')}">${t}${n ? `<span class="cnt">${n}</span>` : ''}</button>`).join('')}
  <a class="btn ghost sm" href="/" target="_blank" style="margin-top:auto">Zobacz stronę ↗</a></nav><section class="main" id="main">${inner}</section></div>`;
  app.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { if (dirty && !confirm('Masz niezapisane zmiany. Wyjść bez zapisu?')) return; dirty = false; view = b.dataset.v; render(); });
  return $('#main');
}
function render() {
  if (!D) return loginView();
  ({ ogloszenia: listView, edytor: () => editor(st.editId), slowniki: taxView, klienci: clientsView, zapytania: leadsView, strony: pagesView, ustawienia: settingsView })[view]();
}

/* ---------- ogłoszenia: lista jak w WordPress ---------- */
function listView() {
  const L = D.listings, T = D.taxonomies;
  const cnt = s => L.filter(l => s === 'all' ? l.status !== 'trash' : l.status === s).length;
  let f = L.filter(l => st.status === 'all' ? l.status !== 'trash' : l.status === st.status);
  const q = st.q.trim().toLowerCase();
  if (q) f = f.filter(l => [l.title, l.make, l.model, l.slug, l.panel && l.panel.vin, l.panel && nameOf(l.panel.client)].join(' ').toLowerCase().includes(q));
  for (const [k, fld] of [['cond', 'condition'], ['cat', 'category'], ['type', 'type'], ['make', 'make'], ['model', 'model']]) if (st[k]) f = f.filter(l => l[fld] === st[k]);
  f.sort((a, b) => String(b.posted).localeCompare(String(a.posted)) || b.id - a.id);
  const per = 20, pages = Math.max(1, Math.ceil(f.length / per)); st.page = Math.min(st.page, pages);
  const rows = f.slice((st.page - 1) * per, st.page * per);
  const models = (T.model || []).filter(m => !st.make || m.startsWith(st.make + '|')).map(m => [m.split('|')[1], m.split('|')[1]]);
  const m = shell(`<div class="row"><h1>Ogłoszenia</h1><button class="btn red sm" id="new">+ Dodaj nowe</button></div>
  <div class="sts">${[['all', 'Wszystkie'], ['publish', 'Opublikowane'], ['draft', 'Szkice'], ['trash', 'Kosz']].map(([k, t]) => `<button data-s="${k}" aria-current="${st.status === k}">${t} (${cnt(k)})</button>`).join(' | ')}</div>
  <div class="flt"><select id="bulk" aria-label="Działania masowe"><option value="">Działania masowe</option><option value="publish">Opublikuj</option><option value="draft">Zmień na szkic</option><option value="trash">Przenieś do kosza</option>${st.status === 'trash' ? '<option value="publish">Przywróć</option>' : ''}</select><button class="btn ghost sm" id="apply">Zastosuj</button>
  <select data-f="cond">${optList(T.condition || [], st.cond, 'Wszystkie stany')}</select><select data-f="cat">${optList(T.category || [], st.cat, 'Wszystkie kategorie')}</select><select data-f="type">${optList(T.type || [], st.type, 'Wszystkie typy')}</select>
  <select data-f="make">${optList(T.make || [], st.make, 'Wszystkie marki')}</select><select data-f="model">${optList(models, st.model, 'Wszystkie modele')}</select>
  <input type="search" id="q" placeholder="Szukaj: tytuł, VIN, klient…" value="${esc(st.q)}"></div>
  <table class="tb"><thead><tr><th style="width:36px"><input type="checkbox" id="all" aria-label="Zaznacz wszystkie"></th><th class="hm">ID</th><th>Tytuł</th><th>Stan</th><th class="hm">Kategoria</th><th class="hm">Marka</th><th>Cena</th><th title="Wyróżnione">★</th><th class="hm">Data</th><th>Status</th></tr></thead>
  <tbody>${rows.map(l => `<tr><td><input type="checkbox" data-c="${l.id}"${st.sel.has(l.id) ? ' checked' : ''} aria-label="Zaznacz"></td><td class="hm">${l.id}</td>
  <td><a class="tt" href="#" data-e="${l.id}">${esc(l.title)}</a>${l.panel && l.panel.client ? `<div style="font-size:12.5px;color:var(--m)">Klient: ${esc(nameOf(l.panel.client))}${l.panel.vin ? ' · ' + esc(l.panel.vin) : ''}</div>` : ''}
  <div class="act"><button data-e="${l.id}">Edytuj</button><a href="/listing/${esc(l.slug)}/" target="_blank">Zobacz</a>${l.status === 'trash' ? `<button data-st="${l.id}:publish">Przywróć</button><button class="dng" data-del="${l.id}">Usuń na stałe</button>` : `<button class="dng" data-st="${l.id}:trash">Kosz</button>`}</div></td>
  <td>${esc(COND[l.condition])}</td><td class="hm">${esc(l.category)}</td><td class="hm">${esc(l.make)}</td><td>${l.price ? fmt(l.price) + ' zł' : '—'}</td>
  <td><button class="star${l.featured ? ' on' : ''}" data-star="${l.id}" aria-label="Wyróżnione">★</button></td><td class="hm">${esc(l.posted)}</td><td><span class="badge b-${l.status}">${STN[l.status]}</span></td></tr>`).join('') || '<tr><td colspan="10" class="empty">Brak ogłoszeń.</td></tr>'}</tbody></table>
  <div class="pg">${f.length} elementów · strona ${st.page} z ${pages} <button data-p="-1" aria-label="Poprzednia">‹</button><button data-p="1" aria-label="Następna">›</button></div>`);
  m.querySelector('#new').onclick = () => { st.editId = 'new'; view = 'edytor'; render(); };
  m.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { st.status = b.dataset.s; st.page = 1; st.sel.clear(); listView(); });
  m.querySelectorAll('[data-f]').forEach(s => s.onchange = () => { st[s.dataset.f] = s.value; if (s.dataset.f === 'make') st.model = ''; st.page = 1; listView(); });
  const qi = m.querySelector('#q'); qi.oninput = () => { st.q = qi.value; st.page = 1; const p = qi.selectionStart; listView(); const n = $('#q'); n.focus(); n.setSelectionRange(p, p); };
  m.querySelectorAll('[data-e]').forEach(b => b.onclick = e => { e.preventDefault(); st.editId = +b.dataset.e; view = 'edytor'; render(); });
  m.querySelectorAll('[data-c]').forEach(c => c.onchange = () => c.checked ? st.sel.add(+c.dataset.c) : st.sel.delete(+c.dataset.c));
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
  if (id === 'new' && st.newFor) { l.condition = 'klienci'; l.panel = { client: st.newFor, vin: '', buy: '', container: '', carrier: '', tracking: '', port: '', auth: '', tr: false, ex: false, doc: 0, port_ph: [], appr: [], docs_f: [] }; st.newFor = null; }
  const P = l.panel || { client: '', vin: '', buy: '', container: '', carrier: '', tracking: '', port: '', auth: '', tr: false, ex: false, doc: 0, port_ph: [], appr: [], docs_f: [] };
  const sel = (n, arr, v, lab) => `<label>${lab}<select name="${n}">${optList(arr, v)}</select></label>`;
  const inp = (n, v, lab, t = 'text', extra = '') => `<label>${lab}<input name="${n}" type="${t}" value="${esc(v)}" ${extra}></label>`;
  const models = () => (T.model || []).filter(m => !l.make || m.startsWith(l.make + '|')).map(m => m.split('|')[1]);
  const privGal = (kind, key) => (P[key] || []).length ? `<div class="gal2">${P[key].map(f => `<figure style="cursor:zoom-in">${kind === 'docs' ? `<a href="/admin/api/listings/${l.id}/private/docs/${esc(f.name)}" target="_blank" style="display:grid;place-items:center;height:100%;color:#fff;font-size:13px;padding:8px;text-align:center">📄 ${esc(f.orig || f.name)}</a>` : `<img src="/admin/api/listings/${l.id}/private/${kind}/${esc(f.name)}" alt="" loading="lazy">`}<button type="button" data-prm="${kind}:${esc(f.name)}" aria-label="Usuń">✕</button></figure>`).join('')}</div>` : '<p class="sub">Brak plików.</p>';
  const m = shell(`<div class="row"><h1>${id === 'new' ? 'Nowe ogłoszenie' : 'Edytuj ogłoszenie'}</h1><div class="tools" style="margin:0"><button class="btn ghost sm" id="back">← Lista</button>${l.id ? `<a class="btn ghost sm" href="/listing/${esc(l.slug)}/" target="_blank">Zobacz na stronie ↗</a>` : ''}</div></div>
  <form id="ef" class="edgrid" autocomplete="off">
  <div>
   <div class="card"><div class="fg">${inp('title', l.title, 'Tytuł *', 'text', 'required style="font-weight:800"')}${inp('slug', l.slug, 'Adres: /listing/…/', 'text', 'placeholder="tworzy się z tytułu"')}</div>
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
   <div class="card" id="pk" ${l.condition === 'klienci' ? '' : 'hidden'}><h3>Panel klienta <span class="sub" style="font-size:13px">(widzi tylko przypisany klient po zalogowaniu)</span></h3>
    <div class="fg" style="margin-top:12px"><label>Klient<select name="p_client">${optList((D.clients || []).map(c => [c.id, `${c.first} ${c.last} · ${c.email}`]), P.client, '— brak —')}</select></label><label>&nbsp;<button type="button" class="btn ghost sm" id="newcl" style="width:100%">+ Nowy klient</button></label>
    ${inp('p_vin', P.vin, 'VIN', 'text', 'style="text-transform:uppercase" maxlength="17"')}${inp('p_buy', P.buy, 'Data zakupu', 'date')}${inp('p_port', P.port, 'Port wysyłkowy')}${inp('p_container', P.container, 'Nr kontenera')}${inp('p_carrier', P.carrier, 'Przewoźnik')}
    ${inp('p_tracking', P.tracking, 'Link do trackingu', 'url', 'placeholder="https://"')}${inp('p_auth', P.auth, 'Link: upoważnienie do odprawy celnej', 'url', 'placeholder="https://"')}</div>
    <div class="fg" style="margin-top:12px"><label>Dokumenty pojazdu<select name="p_doc">${D.DOCS.map((t, i) => `<option value="${i}"${i === (+P.doc || 0) ? ' selected' : ''}>${i + 1}. ${esc(t)}</option>`).join('')}</select></label>
    <label class="sw2">Tłumaczenie dokumentów<input type="checkbox" name="p_tr"${P.tr ? ' checked' : ''}></label><label class="sw2">Wycena do akcyzy<input type="checkbox" name="p_ex"${P.ex ? ' checked' : ''}></label></div>
    ${l.id ? `<div class="sec-t">Zdjęcia z portu (klient może pobrać)</div>${privGal('port', 'port_ph')}<label class="btn ghost sm" style="cursor:pointer;margin-top:10px">+ Wgraj zdjęcia z portu<input type="file" accept="image/*" multiple data-pup="port" hidden></label>
    <div class="sec-t">Dokumenty do pobrania przez klienta (zdjęcia/skany)</div>${privGal('docs', 'docs_f')}<label class="btn ghost sm" style="cursor:pointer;margin-top:10px">+ Wgraj dokumenty<input type="file" accept="image/*" multiple data-pup="docs" hidden></label>
    <div class="sec-t">Zdjęcia do wyceny rzeczoznawcy (min. 20, wgrywa biuro lub klient): <span style="color:${(P.appr || []).length >= 20 ? 'var(--gr)' : 'var(--y)'}">${(P.appr || []).length} / 20</span></div>${privGal('appr', 'appr')}
    <div class="tools" style="margin-top:10px"><label class="btn ghost sm" style="cursor:pointer">+ Wgraj zdjęcia do wyceny (można zaznaczyć wiele naraz)<input type="file" accept="image/*" multiple data-pup="appr" hidden></label>${(P.appr || []).length ? `<a class="btn wh sm" href="/admin/api/listings/${l.id}/zip/appr">Pobierz wszystkie (ZIP)</a>` : ''}</div>` : '<p class="sub" style="margin-top:12px">Zapisz ogłoszenie, aby dodać zdjęcia z portu i dokumenty.</p>'}
   </div>
  </div>
  <aside><div class="card"><h3>Publikacja</h3><div class="fg" style="grid-template-columns:1fr;margin-top:12px">
   <label>Status<select name="status">${Object.entries(STN).map(([k, t]) => `<option value="${k}"${l.status === k ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
   <label>Stan<select name="condition">${(T.condition || []).map(([k, t]) => `<option value="${k}"${l.condition === k ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label>
   ${sel('category', T.category || [], l.category, 'Kategoria')}${sel('type', T.type || [], l.type, 'Typ nadwozia')}
   ${inp('price', l.price, 'Cena (zł, pod dom)', 'text', 'inputmode="numeric" placeholder="np. 148000"')}
   <label>Etap transportu<select name="transport"><option value="0">— nie pokazuj —</option>${D.STATUS.slice(1).map((t, i) => `<option value="${i + 1}"${+l.transport === i + 1 ? ' selected' : ''}>${i + 1}. ${esc(t)}</option>`).join('')}</select></label>
   <label class="sw2">Wyróżnione ★<input type="checkbox" name="featured"${l.featured ? ' checked' : ''}></label>
   ${inp('posted', l.posted, 'Data publikacji', 'date')}
   <label class="sw2" id="ntf" ${l.condition === 'klienci' ? '' : 'hidden'}>E-mail do klienta o zmianie statusu<input type="checkbox" name="notify" checked></label>
  </div><button class="btn red" type="submit" style="width:100%;margin-top:14px">Zapisz</button>
  ${l.id ? `<button type="button" class="btn ghost sm" id="trash" style="width:100%;margin-top:8px">${l.status === 'trash' ? 'Przywróć z kosza' : 'Przenieś do kosza'}</button>` : ''}
  <p class="sub" style="font-size:13px;margin-top:10px">Skrót: Ctrl+S</p></div></aside></form>`);
  const f = m.querySelector('#ef');
  f.addEventListener('input', () => dirty = true);
  m.querySelector('#back').onclick = () => { if (dirty && !confirm('Masz niezapisane zmiany. Wyjść bez zapisu?')) return; dirty = false; view = 'ogloszenia'; render(); };
  f.make.onchange = () => { l.make = f.make.value; f.model.innerHTML = optList(models(), ''); };
  f.condition.onchange = () => { const k = f.condition.value === 'klienci'; m.querySelector('#pk').hidden = !k; m.querySelector('#ntf').hidden = !k; };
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
      price: f.price.value, featured: f.featured.checked, posted: f.posted.value, year: f.year.value, miles: f.miles.value, engine: f.engine.value, power: f.power.value, cylinders: f.cylinders.value, fuel: f.fuel.value,
      gearbox: f.gearbox.value, drive: f.drive.value, color: f.color.value, doors: f.doors.value, equipment: [...f.querySelectorAll('[name=eq]:checked')].map(x => x.value),
      description: m.querySelector('#desc').innerHTML.trim(), gallery: l.gallery, transport: +f.transport.value, extra: l.extra || [] };
    if (body.condition === 'klienci') body.panel = { client: f.p_client.value, vin: f.p_vin.value, buy: f.p_buy.value, port: f.p_port.value, container: f.p_container.value, carrier: f.p_carrier.value, tracking: f.p_tracking.value, auth: f.p_auth.value, doc: +f.p_doc.value, tr: f.p_tr.checked, ex: f.p_ex.checked, notify: f.notify.checked };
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
  <label class="sw2" style="grid-column:1/-1">Wyślij od razu e-mail z kodem logowania<input type="checkbox" name="send" checked></label>
  <div class="row" style="grid-column:1/-1"><button class="btn ghost sm" type="button" data-x>Anuluj</button><button class="btn red sm" type="submit">Utwórz konto</button></div></form>`);
  m.querySelector('#nc').onsubmit = async e => { e.preventDefault(); const f = e.target;
    const r = await api('clients', { method: 'POST', body: { first: f.first.value, last: f.last.value, email: f.email.value, phone: f.phone.value, send: f.send.checked } });
    D.clients.push(r.client); if (f.send.checked) mailBox(r); else { modal(`<h3>Konto utworzone</h3><p class="sub">Kod jednorazowy: <b style="color:#fff;font-size:20px">${esc(r.code)}</b> (ważny 30 dni)</p><button class="btn red sm" data-x style="margin-top:14px">OK</button>`); }
    done && done(r.client); };
}
function assignCar(c) {
  const mine = () => D.listings.filter(l => l.panel && l.panel.client === c.id && l.status !== 'trash');
  const md = modal(`<h2 class="h2" style="font-size:24px">Auta klienta: ${esc(c.first)} ${esc(c.last)}</h2>
  <div id="asMine" style="margin-top:12px"></div>
  <div class="flt" style="margin-top:16px"><input type="search" id="asq" placeholder="Szukaj auta: marka, model, VIN, rocznik…"></div>
  <div id="asRes" style="max-height:340px;overflow:auto;margin-top:8px"></div>
  <p class="sub" style="font-size:13px">Wybrane auto trafi do kategorii „Auta klientów” i pojawi się w panelu klienta. Statusy i zdjęcia uzupełniasz w edycji ogłoszenia.</p>
  <div class="row" style="margin-top:14px"><button class="btn ghost sm" type="button" id="asNew">+ Nowe auto dla klienta</button><button class="btn red sm" type="button" data-x>Gotowe</button></div>`);
  const row = (l, btn) => `<div style="display:flex;align-items:center;gap:12px;padding:8px 0;border-bottom:1px solid rgba(255,255,255,.08)">${l.gallery && l.gallery[0] ? `<img src="${esc(l.gallery[0])}" alt="" style="width:64px;height:44px;object-fit:cover;border-radius:8px;flex:none">` : '<span style="width:64px;flex:none"></span>'}<div style="flex:1;min-width:0"><b>${esc(l.title)}</b><div class="sub" style="font-size:12.5px;margin:0">${esc([l.year, l.panel && l.panel.vin, l.panel && l.panel.client && l.panel.client !== c.id ? 'przypisane: ' + nameOf(l.panel.client) : ''].filter(Boolean).join(' · '))}</div></div>${btn}</div>`;
  const draw = () => {
    const my = mine();
    md.querySelector('#asMine').innerHTML = my.length ? `<div class="sub" style="margin:0 0 4px;font-weight:700">Przypisane (${my.length})</div>` + my.map(l => row(l, `<button class="btn ghost sm" data-un="${l.id}">Odepnij</button>`)).join('') : '<p class="sub" style="margin:0">Klient nie ma jeszcze przypisanego auta.</p>';
    const q = md.querySelector('#asq').value.trim().toLowerCase();
    const res = D.listings.filter(l => l.status !== 'trash' && !(l.panel && l.panel.client === c.id) && (!q || `${l.title} ${l.make} ${l.model} ${l.year} ${(l.panel || {}).vin || ''}`.toLowerCase().includes(q)))
      .sort((a, b) => (a.condition === 'klienci') - (b.condition === 'klienci') || 0).reverse().slice(0, 40);
    md.querySelector('#asRes').innerHTML = res.map(l => row(l, `<button class="btn red sm" data-pin="${l.id}">Przypisz</button>`)).join('') || '<p class="sub">Brak wyników.</p>';
    md.querySelectorAll('[data-pin],[data-un]').forEach(b => b.onclick = async () => {
      const id = +(b.dataset.pin || b.dataset.un), l = D.listings.find(x => x.id === id);
      const go = async () => { const r = await api(`clients/${c.id}/assign`, { method: 'POST', body: { listing: id, unassign: !!b.dataset.un } }); Object.assign(l, r.listing); draw(); };
      if (b.dataset.pin && l.panel && l.panel.client && l.panel.client !== c.id && !confirmSwap(l)) return;
      go();
    });
  };
  const confirmSwap = l => { const w = md.querySelector('#asWarn'); if (w && w.dataset.id == l.id) { w.remove(); return true; } md.querySelector('#asRes').insertAdjacentHTML('beforebegin', `<p id="asWarn" data-id="${l.id}" style="color:#FFC542;font-weight:700">To auto jest przypisane do: ${esc(nameOf(l.panel.client))}. Kliknij „Przypisz” jeszcze raz, żeby przenieść je do tego klienta.</p>`); return false; };
  md.querySelector('#asq').oninput = draw;
  md.querySelector('#asNew').onclick = () => { st.newFor = c.id; st.editId = 'new'; mod.innerHTML = ''; view = 'edytor'; render(); };
  md.addEventListener('click', e => { if (e.target.closest('[data-x]') || e.target === md) clientsView(); });
  draw();
}
function clientsView() {
  const q = (st.cq || '').toLowerCase();
  const list = D.clients.filter(c => !q || `${c.first} ${c.last} ${c.email} ${c.phone}`.toLowerCase().includes(q));
  const cars = id => D.listings.filter(l => l.panel && l.panel.client === id && l.status !== 'trash');
  const m = shell(`<div class="row"><h1>Klienci</h1><button class="btn red sm" id="add">+ Dodaj klienta</button></div>
  <p class="sub">Klient loguje się na /panel-klienta/ e-mailem i kodem z maila, potem ustawia własne hasło (nie wygasa). Auto przypiszesz przyciskiem „Przypisz auto” albo w edycji ogłoszenia.</p>
  <div class="flt"><input type="search" id="cq" placeholder="Szukaj klienta…" value="${esc(st.cq || '')}"></div>
  <table class="tb"><thead><tr><th>Klient</th><th class="hm">Telefon</th><th>Auta</th><th>Konto</th><th></th></tr></thead><tbody>
  ${list.map(c => `<tr><td><b>${esc(c.first)} ${esc(c.last)}</b><div class="sub" style="font-size:13px;margin:0">${esc(c.email)}</div></td><td class="hm">${esc(c.phone)}</td>
  <td>${cars(c.id).map(l => `<a class="tt" href="#" data-e="${l.id}" style="display:block;font-weight:600">${esc(l.title)}</a>`).join('') || '—'}</td>
  <td>${c.active ? '<span class="badge b-publish">Aktywne</span>' : `<span class="badge b-draft">Czeka na 1. logowanie</span>`}</td>
  <td><div class="act"><button data-as="${c.id}">Przypisz auto</button><button data-code="${c.id}">Wyślij nowy kod</button><button data-ed="${c.id}">Edytuj</button><button class="dng" data-rm="${c.id}">Usuń</button></div></td></tr>`).join('') || '<tr><td colspan="5" class="empty">Brak klientów.</td></tr>'}</tbody></table>`);
  m.querySelector('#add').onclick = () => addClient(() => clientsView());
  const ci = m.querySelector('#cq'); ci.oninput = () => { st.cq = ci.value; clientsView(); const n = $('#cq'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); };
  m.querySelectorAll('[data-e]').forEach(b => b.onclick = e => { e.preventDefault(); st.editId = +b.dataset.e; view = 'edytor'; render(); });
  m.querySelectorAll('[data-as]').forEach(b => b.onclick = () => assignCar(D.clients.find(x => x.id === b.dataset.as)));
  m.querySelectorAll('[data-code]').forEach(b => b.onclick = () => ask('Wysłać nowy kod? Dotychczasowe hasło klienta przestanie działać.', 'Wyślij kod', async () => { const r = await api(`clients/${b.dataset.code}/code`, { method: 'POST' }); Object.assign(D.clients.find(c => c.id === r.client.id), r.client); mailBox(r); clientsView(); }));
  m.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => ask('Usunąć klienta?', 'Usuń', async () => { await api('clients/' + b.dataset.rm, { method: 'DELETE' }); D.clients = D.clients.filter(c => c.id !== b.dataset.rm); clientsView(); }));
  m.querySelectorAll('[data-ed]').forEach(b => b.onclick = () => { const c = D.clients.find(x => x.id === b.dataset.ed);
    const md = modal(`<h2 class="h2" style="font-size:24px">Edytuj klienta</h2><form class="fg" id="ec" style="margin-top:16px"><label>Imię<input name="first" value="${esc(c.first)}"></label><label>Nazwisko<input name="last" value="${esc(c.last)}"></label><label>E-mail<input name="email" type="email" value="${esc(c.email)}"></label><label>Telefon<input name="phone" value="${esc(c.phone)}"></label><div class="row" style="grid-column:1/-1"><button class="btn ghost sm" type="button" data-x>Anuluj</button><button class="btn red sm">Zapisz</button></div></form>`);
    md.querySelector('#ec').onsubmit = async e => { e.preventDefault(); const f = e.target; const r = await api('clients/' + c.id, { method: 'PUT', body: { first: f.first.value, last: f.last.value, email: f.email.value, phone: f.phone.value } }); Object.assign(c, r.client); mod.innerHTML = ''; clientsView(); }; });
}

/* ---------- zapytania ---------- */
async function leadsView() {
  const r = await api('leads'); const L = r.leads;
  const m = shell(`<div class="row"><h1>Zapytania</h1><button class="btn ghost sm" id="csv">Eksport CSV (Excel)</button></div><p class="sub">Wszystkie formularze ze strony: wycena, kontakt, rezerwacje lawety i busa, zapytania o auta.</p>
  <div class="list">${L.map(l => `<details class="car" data-id="${l.id}"><summary><span><b>${esc(l.form)}</b><br><span class="vin">${new Date(l.at).toLocaleString('pl-PL')} · ${esc((l.fields.find(f => /imi|nazw/i.test(f[0])) || [, ''])[1])} ${esc((l.fields.find(f => /tel/i.test(f[0])) || [, ''])[1])}</span></span><span class="badge ${l.status === 'nowe' ? 'b-draft' : l.status === 'w toku' ? 'b-publish' : 'b-trash'}">${esc(l.status)}</span></summary>
  <div class="ed"><div class="lead-f">${l.fields.map(f => `<span>${esc(f[0])}</span><b style="font-weight:600;white-space:pre-wrap">${/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f[1]) ? `<a href="mailto:${esc(f[1])}" style="color:#8FB4FF">${esc(f[1])}</a>` : /^\+?[\d\s-]{9,}$/.test(f[1]) ? `<a href="tel:${esc(f[1].replace(/\s/g, ''))}" style="color:#8FB4FF">${esc(f[1])}</a>` : esc(f[1])}</b>`).join('')}<span>Strona</span><b style="font-weight:600">${esc(l.page)}</b></div>
  <div class="fg"><label>Status<select data-ls="${l.id}">${['nowe', 'w toku', 'zamknięte'].map(s => `<option${s === l.status ? ' selected' : ''}>${s}</option>`).join('')}</select></label><label>Notatka<input data-ln="${l.id}" value="${esc(l.note)}"></label></div>
  <div class="row"><span></span><button class="btn ghost sm" data-ld="${l.id}">Usuń</button></div></div></details>`).join('') || '<div class="empty card">Brak zapytań.</div>'}</div>`);
  const put = async (id, b) => { await api('leads/' + id, { method: 'PUT', body: b }); const x = L.find(l => l.id === id); Object.assign(x, b); D.leadsNew = L.filter(l => l.status === 'nowe').length; };
  m.querySelectorAll('[data-ls]').forEach(s => s.onchange = async () => { await put(+s.dataset.ls, { status: s.value }); toast('Zapisano.'); leadsView(); });
  m.querySelectorAll('[data-ln]').forEach(s => s.onchange = async () => { await put(+s.dataset.ln, { note: s.value }); toast('Notatka zapisana.'); });
  m.querySelectorAll('[data-ld]').forEach(b => b.onclick = () => ask('Usunąć zapytanie?', 'Usuń', async () => { await api('leads/' + b.dataset.ld, { method: 'DELETE' }); leadsView(); }));
  m.querySelector('#csv').onclick = () => { const q = v => '"' + String(v ?? '').replace(/"/g, '""') + '"'; const rows = [['Data', 'Formularz', 'Status', 'Notatka', 'Strona', 'Dane'].map(q).join(';'), ...L.map(l => [new Date(l.at).toLocaleString('pl-PL'), l.form, l.status, l.note, l.page, l.fields.map(f => f[0] + ': ' + f[1]).join(' | ')].map(q).join(';'))];
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + rows.join('\n')], { type: 'text/csv' })); a.download = 'zapytania-jokercarsusa.csv'; a.click(); };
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
    ['facebook', 'Facebook (link)'], ['instagram', 'Instagram (link)'], ['rentPhone', 'Telefon Joker Rent'], ['rating', 'Ocena Google (na razie ręcznie)'], ['footerAbout', 'Tekst w stopce pod logo']];
  const m = shell(`<h1>Ustawienia</h1><p class="sub">Dane w nagłówku, stopce, karcie auta i mailach. Zmiana działa na całej stronie od razu.</p>
  <form class="card" id="sf"><div class="fg">${F.map(([k, l]) => `<label>${l}<input name="${k}" value="${esc(s[k])}"></label>`).join('')}</div>
  <p class="sub" style="margin-top:14px">E-maile: ${D.smtp ? '<b style="color:var(--gr)">SMTP działa</b>' : '<b style="color:var(--y)">SMTP nieustawiony</b> – formularze zapisują się w Zapytaniach, ale maile nie wychodzą (ustaw SMTP_* w pliku .env na serwerze).'}</p>
  <div class="row" style="margin-top:14px"><span></span><button class="btn red sm">Zapisz ustawienia</button></div></form>`);
  m.querySelector('#sf').onsubmit = async e => { e.preventDefault(); const b = {}; F.forEach(([k]) => b[k] = e.target[k].value); const r = await api('settings', { method: 'PUT', body: b }); D.settings = r.settings; toast('Zapisano ustawienia.'); };
}

boot();
})();
