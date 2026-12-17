// Panel /admin: logowanie (ADMIN_PASSWORD z .env), API JSON, wgrywanie zdjęć. Interfejs: folder admin/.
const path = require('path');
const fs = require('fs');
const express = require('express');
const auth = require('./auth');
const store = require('./store');
const S = require('./site');
const files = require('./files');
const zip = require('./zip');
const mail = require('./mail');
const cars = require('./cars');

const router = express.Router();
const json = express.json({ limit: '3mb' });
// hasło właściciela: po resecie mailem zapisane (scrypt) w data/admin.json i zastępuje ADMIN_PASSWORD;
// apv = wersja – po resecie stare sesje właściciela wygasają. ADMIN_PASSWORD_2 (webmaster) działa zawsze.
const adm = () => store.read('admin', {});
const isAdmin = req => { const s = auth.getSession(req, 'jc_admin'); return !!s && (s.apv === 'w' || (s.apv || 0) === (adm().apv || 0)); };
const baseUrl = req => process.env.SITE_URL ? process.env.SITE_URL.replace(/\/+$/, '') : `${req.protocol}://${req.get('host')}`;

router.use((req, res, next) => { res.set('Cache-Control', 'no-store'); res.set('X-Robots-Tag', 'noindex'); next(); });

/* ---------- logowanie ---------- */
router.post('/api/login', json, (req, res) => {
  const pw = process.env.ADMIN_PASSWORD;
  if (!pw) return res.status(503).json({ ok: false, error: 'Panel wyłączony: brak ADMIN_PASSWORD w .env.' });
  if (auth.tooMany(req.ip)) return res.status(429).json({ ok: false, error: 'Za dużo prób. Spróbuj za 15 minut.' });
  const given = String((req.body || {}).password || '');
  // drugie hasło (ADMIN_PASSWORD_2) – osobne dla webmastera, żeby nie dzielić hasła z właścicielem
  const eq = p => { if (!p) return false; const a = Buffer.from(given), b = Buffer.from(p); return a.length === b.length && require('crypto').timingSafeEqual(a, b); };
  const A = adm(), owner = A.hash ? auth.verify(given, A.hash) : eq(pw), web = !owner && eq(process.env.ADMIN_PASSWORD_2);
  if (!owner && !web) { auth.failed(req.ip); return res.status(401).json({ ok: false, error: 'Nieprawidłowe hasło.' }); }
  auth.ok(req.ip);
  auth.setSession(res, 'jc_admin', { role: 'admin', apv: web ? 'w' : (A.apv || 0) }, 14);
  res.json({ ok: true });
});

/* ---------- reset hasła właściciela: link na e-mail biura (ADMIN_EMAIL, domyślnie biuro@) ---------- */
const ADMIN_EMAIL = () => process.env.ADMIN_EMAIL || 'biuro@jokercarsusa.pl';
const sha = t => require('crypto').createHash('sha256').update(String(t)).digest('hex');
const mask = e => e.replace(/^(.)[^@]*(@.*)$/, '$1•••$2');
router.post('/api/reset-request', json, async (req, res) => {
  if (!mail.enabled()) return res.status(503).json({ ok: false, error: 'Poczta nie jest ustawiona – hasło zmieni webmaster.' });
  const A = adm(), to = ADMIN_EMAIL();
  if (A.resetAt && Date.now() - A.resetAt < 5 * 60e3) return res.json({ ok: true, to: mask(to) });
  const token = require('crypto').randomBytes(24).toString('base64url');
  store.write('admin', { ...A, reset: { h: sha(token), exp: Date.now() + 30 * 60e3 }, resetAt: Date.now() });
  const link = `${baseUrl(req)}/admin/#reset=${token}`;
  mail.send({ to, subject: 'Reset hasła do panelu admina – JOKER CARS USA',
    text: `Ktoś poprosił o zmianę hasła do panelu admina.\n\nUstaw nowe hasło (link ważny 30 minut):\n${link}\n\nJeśli to nie Ty, zignoruj tę wiadomość – obecne hasło dalej działa.`,
    html: mail.layout('Reset hasła do panelu', `<p>Ktoś poprosił o zmianę hasła do panelu admina.</p><p><a href="${mail.esc(link)}" style="display:inline-block;background:#F72723;color:#fff;padding:12px 20px;border-radius:10px;font-weight:700;text-decoration:none">Ustaw nowe hasło</a></p><p>Link jest ważny 30 minut. Jeśli to nie Ty, zignoruj tę wiadomość – obecne hasło dalej działa.</p>`)
  }, 'reset-admin');
  res.json({ ok: true, to: mask(to) });
});
router.post('/api/reset', json, (req, res) => {
  const { token, password } = req.body || {}, A = adm();
  if (auth.tooMany(req.ip)) return res.status(429).json({ ok: false, error: 'Za dużo prób. Spróbuj za 15 minut.' });
  if (!A.reset || A.reset.exp < Date.now() || sha(token) !== A.reset.h) { auth.failed(req.ip); return res.status(400).json({ ok: false, error: 'Link wygasł albo jest nieprawidłowy. Poproś o nowy.' }); }
  const pw = String(password || '');
  if (pw.length < 10) return res.status(400).json({ ok: false, error: 'Hasło musi mieć co najmniej 10 znaków.' });
  const apv = (A.apv || 0) + 1;
  store.write('admin', { hash: auth.hash(pw), apv, changed: new Date().toISOString() });
  auth.ok(req.ip);
  auth.setSession(res, 'jc_admin', { role: 'admin', apv }, 14);
  res.json({ ok: true });
});
router.post('/api/logout', (req, res) => { auth.clearSession(res, 'jc_admin'); res.json({ ok: true }); });

// interfejs panelu (statyczny) – dostępny zawsze, dane tylko po zalogowaniu
router.use(express.static(path.join(__dirname, '..', 'admin'), { index: 'index.html' }));

router.use('/api', (req, res, next) => isAdmin(req) ? next() : res.status(401).json({ ok: false, error: 'Zaloguj się.' }));

/* ---------- dane startowe ---------- */
const publicClient = c => ({ id: c.id, first: c.first, last: c.last, email: c.email, phone: c.phone, address: c.address || '', zip: c.zip || '', city: c.city || '', active: !!c.pass, otpExp: c.otpExp || null, created: c.created });
router.get('/api/bootstrap', (req, res) => {
  res.json({
    ok: true, listings: S.listings(), views: require('./views').all(), taxonomies: S.taxonomies(), settings: store.read('settings', {}),
    pages: S.pages().map(p => ({ path: p.path, title: p.title, desc: p.desc })),
    clients: store.read('clients', []).map(publicClient), cars: cars.all(),
    leadsNew: store.read('leads', []).filter(l => l.status === 'nowe').length,
    STATUS: S.STATUS, DOCS: S.DOCS, smtp: mail.enabled()
  });
});

// Google: stan i ręczne odświeżenie oceny/opinii
router.get('/api/google', (req, res) => res.json({ ok: true, ...require('./google').status() }));
router.post('/api/google-refresh', async (req, res) => { const G = require('./google'); await G.refresh(); res.json({ ok: true, ...G.status() }); });

// lekki „puls” dla samoodświeżania panelu (licznik zapytań, sygnatury zmian)
router.get('/api/pulse', (req, res) => {
  const L = store.read('leads', []);
  const carsSig = cars.all().map(c => c.id + '.' + (c.updated || '') + '.' + (c.appr || []).length).join('|');
  res.set('Cache-Control', 'no-store').json({ ok: true, leadsNew: L.filter(l => l.status === 'nowe').length, leadsSig: L.length + ':' + (L[0] ? L[0].id : 0),
    carsSig: require('crypto').createHash('sha1').update(carsSig).digest('hex').slice(0, 12) });
});

/* ---------- ogłoszenia ---------- */
const FIELDS = ['title', 'slug', 'status', 'condition', 'category', 'type', 'make', 'model', 'price', 'featured', 'sold', 'vin', 'posted', 'year', 'miles', 'engine', 'power', 'cylinders', 'fuel', 'gearbox', 'drive', 'color', 'doors', 'equipment', 'description', 'gallery', 'transport', 'extra'];
const PANEL = ['client', 'vin', 'buy', 'container', 'carrier', 'tracking', 'port', 'auth', 'tr', 'ex', 'doc', 'notify'];

function clean(input, prev = {}) {
  const l = { ...prev };
  for (const k of FIELDS) if (input[k] !== undefined) l[k] = input[k];
  l.title = String(l.title || '').trim().slice(0, 160) || 'Nowe auto';
  l.status = ['publish', 'draft', 'trash'].includes(l.status) ? l.status : 'draft';
  l.condition = l.condition === 'klienci' ? 'klienci' : 'sprzedaz';
  l.featured = !!l.featured; l.sold = !!l.sold;
  l.vin = String(l.vin || '').toUpperCase().replace(/\s+/g, '').slice(0, 20);
  l.price = String(l.price ?? '').replace(/[^\d]/g, '');
  l.miles = l.miles === '' || l.miles == null ? '' : +String(l.miles).replace(/[^\d]/g, '') || '';
  l.transport = Math.max(0, Math.min(5, +l.transport || 0));
  l.equipment = Array.isArray(l.equipment) ? l.equipment.map(String).filter(Boolean).slice(0, 120) : [];
  l.gallery = Array.isArray(l.gallery) ? l.gallery.map(String).filter(u => /^(\/uploads\/|\/assets\/|https?:\/\/)/.test(u)).slice(0, 200) : [];
  l.extra = Array.isArray(l.extra) ? l.extra.filter(x => Array.isArray(x) && x[0] && x[1]).map(x => [String(x[0]).slice(0, 60), String(x[1]).slice(0, 200)]) : [];
  l.posted = /^\d{4}-\d{2}-\d{2}$/.test(l.posted) ? l.posted : new Date().toISOString().slice(0, 10);
  for (const k of ['category', 'type', 'make', 'model', 'year', 'engine', 'power', 'cylinders', 'fuel', 'gearbox', 'drive', 'color', 'doors']) l[k] = String(l[k] ?? '').slice(0, 120);
  l.description = String(l.description || '').slice(0, 50000);
  // adres /listing/<slug>/ – unikalny
  let slug = S.slugify(l.slug || l.title);
  const others = S.listings().filter(x => x.id !== l.id);
  let s = slug, i = 2; while (others.some(x => x.slug === s)) s = `${slug}-${i++}`;
  l.slug = s;
  // dane panelu klienta – tylko dla „Auta klientów”
  if (input.panel !== undefined) {
    const p = input.panel ? { ...(prev.panel || {}) } : null;
    if (p) for (const k of PANEL) if (input.panel[k] !== undefined) p[k] = input.panel[k];
    if (p) {
      p.tr = !!p.tr; p.ex = !!p.ex; p.doc = Math.max(0, Math.min(6, +p.doc || 0));
      for (const k of ['client', 'vin', 'buy', 'container', 'carrier', 'tracking', 'port', 'auth']) p[k] = String(p[k] ?? '').trim().slice(0, 300);
      for (const k of ['tracking', 'auth']) if (p[k] && !/^https?:\/\//.test(p[k])) p[k] = '';
      p.vin = p.vin.toUpperCase();
      p.port_ph = (prev.panel || {}).port_ph || []; p.appr = (prev.panel || {}).appr || []; p.docs_f = (prev.panel || {}).docs_f || [];
    }
    l.panel = p;
  }
  return l;
}

function notifyClient(req, before, after) {
  // e-mail do klienta, gdy zmieni się etap transportu albo status dokumentów
  const p = after.panel; if (!p || !p.client) return;
  const c = store.read('clients', []).find(x => x.id === p.client); if (!c || !c.email) return;
  const b = before || {}, bp = b.panel || {};
  const ch = [];
  if ((+b.transport || 0) !== after.transport && after.transport) ch.push(['Transport', S.STATUS[after.transport]]);
  if (bp.client === p.client && (+bp.doc || 0) !== p.doc) ch.push(['Dokumenty pojazdu', S.DOCS[p.doc]]);
  if (!ch.length) return;
  const link = baseUrl(req) + '/panel-klienta/';
  mail.send({
    to: c.email, subject: `${after.title}: nowy status – JOKER CARS USA`,
    text: `Dzień dobry ${c.first},\n\nmamy nowy status Twojego auta ${after.title}:\n${ch.map(x => `${x[0]}: ${x[1]}`).join('\n')}\n\nSzczegóły w panelu klienta: ${link}\n\nJOKER CARS USA`,
    html: mail.layout('Nowy status auta', `<p>Dzień dobry ${mail.esc(c.first)},</p><p>mamy nowy status Twojego auta <b>${mail.esc(after.title)}</b>:</p>${mail.table(ch)}<p style="margin-top:18px"><a href="${link}" style="background:#F72723;color:#fff;padding:12px 18px;border-radius:10px;text-decoration:none;font-weight:700">Otwórz panel klienta</a></p>`)
  }, 'status');
}

router.post('/api/listings', json, (req, res) => {
  const list = S.listings();
  const l = clean({ ...req.body, id: undefined }, { id: store.nextId(list) });
  l.id = store.nextId(list);
  if (l.condition === 'klienci' && l.panel === undefined) l.panel = clean({ panel: {} }, l).panel;
  store.write('listings', [l, ...list]);
  res.json({ ok: true, listing: l });
});
router.put('/api/listings/:id', json, (req, res) => {
  const list = S.listings(), i = list.findIndex(x => x.id === +req.params.id);
  if (i < 0) return res.status(404).json({ ok: false, error: 'Nie ma takiego ogłoszenia.' });
  const before = list[i];
  const l = clean(req.body, before);
  list[i] = l; store.write('listings', list);
  if ((req.body.panel || {}).notify !== false) notifyClient(req, before, l);
  res.json({ ok: true, listing: l });
});
router.delete('/api/listings/:id', (req, res) => {
  // usuwa na stałe – tylko z kosza
  const list = S.listings(), l = list.find(x => x.id === +req.params.id);
  if (!l) return res.status(404).json({ ok: false });
  if (l.status !== 'trash') return res.status(400).json({ ok: false, error: 'Najpierw przenieś ogłoszenie do kosza.' });
  l.gallery.forEach(files.removePublic);
  fs.rm(path.join(__dirname, '..', 'data', 'private', String(l.id)), { recursive: true, force: true }, () => {});
  store.write('listings', list.filter(x => x !== l));
  res.json({ ok: true });
});
router.post('/api/listings/bulk', json, (req, res) => {
  const { ids = [], status } = req.body || {};
  if (!['publish', 'draft', 'trash'].includes(status)) return res.status(400).json({ ok: false });
  const list = S.listings(); list.forEach(l => { if (ids.includes(l.id)) l.status = status; });
  store.write('listings', list); res.json({ ok: true });
});

/* ---------- zdjęcia ---------- */
router.post('/api/upload', files.uploader(() => files.pubDir(), 60), (req, res) => {
  res.json({ ok: true, urls: (req.files || []).map(f => files.pubUrl(f.path)) });
});
// prywatne: zdjęcia z portu (port) i dokumenty (docs) dodaje Joker; zdjęcia do rzeczoznawcy (appr) – klient
router.post('/api/listings/:id/private/:kind', (req, res, next) => {
  const l = S.listings().find(x => x.id === +req.params.id);
  if (!l || !l.panel || !files.KINDS.includes(req.params.kind)) return res.status(404).json({ ok: false });
  next();
}, (req, res, next) => files.uploader(r => files.privDir(r.params.id, r.params.kind), 60)(req, res, next), (req, res) => {
  const list = S.listings(), l = list.find(x => x.id === +req.params.id), key = { port: 'port_ph', appr: 'appr', docs: 'docs_f' }[req.params.kind];
  l.panel[key] = [...(l.panel[key] || []), ...(req.files || []).map(f => ({ name: path.basename(f.path), orig: f.originalname, at: new Date().toISOString() }))];
  store.write('listings', list);
  res.json({ ok: true, listing: l });
});
router.delete('/api/listings/:id/private/:kind/:name', (req, res) => {
  const list = S.listings(), l = list.find(x => x.id === +req.params.id), key = { port: 'port_ph', appr: 'appr', docs: 'docs_f' }[req.params.kind];
  if (!l || !l.panel || !key) return res.status(404).json({ ok: false });
  l.panel[key] = (l.panel[key] || []).filter(f => f.name !== req.params.name);
  fs.rm(files.privPath(l.id, req.params.kind, req.params.name), { force: true }, () => {});
  store.write('listings', list); res.json({ ok: true, listing: l });
});
router.get('/api/listings/:id/private/:kind/:name', (req, res) => {
  const p = files.privPath(req.params.id, req.params.kind, req.params.name);
  fs.existsSync(p) ? res.sendFile(p) : res.status(404).end();
});
router.get('/api/listings/:id/zip/:kind', (req, res) => {
  const l = S.listings().find(x => x.id === +req.params.id), key = { port: 'port_ph', appr: 'appr', docs: 'docs_f' }[req.params.kind];
  if (!l || !l.panel || !key) return res.status(404).end();
  const list = (l.panel[key] || []).map((f, i) => ({ name: `${String(i + 1).padStart(2, '0')}-${f.name}`, path: files.privPath(l.id, req.params.kind, f.name) }));
  const name = `${{ appr: 'rzeczoznawca', port: 'port', docs: 'dokumenty' }[req.params.kind]}-${(l.panel.vin || l.slug)}.zip`;
  res.set({ 'Content-Type': 'application/zip', 'Content-Disposition': `attachment; filename="${name}"` }).send(zip.build(list));
});

/* ---------- słowniki, ustawienia ---------- */
router.put('/api/taxonomies', json, (req, res) => {
  const t = req.body || {}, out = {};
  for (const [k, v] of Object.entries(t)) if (Array.isArray(v)) out[k] = v.slice(0, 2000);
  store.write('taxonomies', out); res.json({ ok: true, taxonomies: out });
});
router.post('/api/mail-test', json, async (req, res) => {
  const to = String((req.body || {}).to || mail.TO()).trim();
  const r = await mail.test(to); res.json({ ...r, ok: true, sent: r.ok, to, from: mail.FROM() });
});
router.put('/api/settings', json, (req, res) => {
  const prev = store.read('settings', {}), out = { ...prev };
  for (const [k, v] of Object.entries(req.body || {})) if (typeof v === 'string' && /^[a-z][A-Za-z0-9]{0,30}$/.test(k)) out[k] = String(v).slice(0, 2000);
  store.write('settings', out); res.json({ ok: true, settings: out });
});

/* ---------- strony (treści) ---------- */
router.get('/api/pages', (req, res) => {
  const p = S.pageByPath(String(req.query.path || ''));
  p ? res.json({ ok: true, page: p }) : res.status(404).json({ ok: false });
});
router.put('/api/pages', json, (req, res) => {
  const b = req.body || {}, list = S.pages(), p = list.find(x => x.path === b.path);
  if (!p) return res.status(404).json({ ok: false, error: 'Nie ma takiej strony.' });
  if (typeof b.title === 'string') p.title = b.title.slice(0, 120);
  if (typeof b.desc === 'string') p.desc = b.desc.slice(0, 320);
  if (typeof b.body === 'string') {
    if (b.body.length < 50) return res.status(400).json({ ok: false, error: 'Treść strony jest pusta – nie zapisano.' });
    // historia: 20 ostatnich wersji treści strony
    const hist = store.read('history', []);
    hist.unshift({ path: p.path, at: new Date().toISOString(), body: p.body });
    store.write('history', hist.filter((h, i, a) => a.slice(0, i).filter(x => x.path === h.path).length < 20));
    p.body = b.body;
  }
  store.write('pages', list); res.json({ ok: true });
});
router.get('/api/history', (req, res) => {
  res.json({ ok: true, history: store.read('history', []).filter(h => !req.query.path || h.path === req.query.path).map(h => ({ path: h.path, at: h.at, size: h.body.length })) });
});
router.post('/api/history/restore', json, (req, res) => {
  const { path: p, at } = req.body || {};
  const h = store.read('history', []).find(x => x.path === p && x.at === at), list = S.pages(), pg = list.find(x => x.path === p);
  if (!h || !pg) return res.status(404).json({ ok: false });
  pg.body = h.body; store.write('pages', list); res.json({ ok: true });
});

/* ---------- klienci ---------- */
function sendCode(req, c, code) {
  const link = baseUrl(req) + '/panel-klienta/aktywuj/?e=' + encodeURIComponent(c.email) + '&k=' + code;
  const text = `Dzień dobry ${c.first},\n\nzałożyliśmy dla Ciebie konto w panelu klienta JOKER CARS USA. Zobaczysz w nim status transportu auta, dokumenty i zdjęcia.\n\nKliknij link i ustaw własne hasło (nie wygasa):\n${link}\n\nPotem logujesz się na ${baseUrl(req)}/panel-klienta/\nLogin: ${c.email}\n(Zapasowo: kod jednorazowy ${code})\nLink i kod są ważne 30 dni.\n\nPozdrawiamy,\nJOKER CARS USA · ${S.settings().phone}`;
  const html = mail.layout('Panel klienta', `<p>Dzień dobry ${mail.esc(c.first)},</p><p>założyliśmy dla Ciebie konto w panelu klienta. Zobaczysz w nim status transportu auta, dokumenty i zdjęcia.</p>${mail.table([['Login', c.email], ['Kod jednorazowy', code]])}<p style="margin-top:18px"><a href="${link}" style="background:#F72723;color:#fff;padding:12px 18px;border-radius:10px;text-decoration:none;font-weight:700">Ustaw hasło i wejdź do panelu</a></p><p style="color:#5B6B82;font-size:13px">Po kliknięciu ustawisz własne hasło – nie wygasa. Link i kod są ważne 30 dni.</p>`);
  mail.send({ to: c.email, subject: 'Twój panel klienta JOKER CARS USA', text, html }, 'klient');
  return { text };
}
function newCode(c) { const code = auth.otp(); c.otp = auth.hash(code); c.otpExp = Date.now() + 30 * 864e5; return code; }

router.post('/api/clients', json, (req, res) => {
  const b = req.body || {}, list = store.read('clients', []);
  const email = String(b.email || '').trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return res.status(400).json({ ok: false, error: 'Podaj poprawny e-mail.' });
  if (list.some(c => c.email === email)) return res.status(400).json({ ok: false, error: 'Klient z tym e-mailem już istnieje.' });
  const c = { id: 'k' + Date.now().toString(36), first: String(b.first || '').trim().slice(0, 60), last: String(b.last || '').trim().slice(0, 80), email, phone: String(b.phone || '').slice(0, 40), address: String(b.address || '').trim().slice(0, 160), zip: String(b.zip || '').trim().slice(0, 12), city: String(b.city || '').trim().slice(0, 80), pass: null, pv: 1, created: new Date().toISOString() };
  const code = newCode(c);
  store.write('clients', [...list, c]);
  const m = b.send === false ? { text: '' } : sendCode(req, c, code);
  res.json({ ok: true, client: publicClient(c), code, mail: m.text, smtp: mail.enabled() });
});
router.put('/api/clients/:id', json, (req, res) => {
  const list = store.read('clients', []), c = list.find(x => x.id === req.params.id);
  if (!c) return res.status(404).json({ ok: false });
  for (const k of ['first', 'last', 'phone', 'zip', 'city']) if (typeof req.body[k] === 'string') c[k] = req.body[k].trim().slice(0, 80);
  if (typeof req.body.address === 'string') c.address = req.body.address.trim().slice(0, 160);
  if (typeof req.body.email === 'string') {
    const e = req.body.email.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) return res.status(400).json({ ok: false, error: 'Podaj poprawny e-mail.' });
    if (list.some(x => x.email === e && x.id !== c.id)) return res.status(400).json({ ok: false, error: 'Inny klient ma już ten e-mail.' });
    c.email = e;
  }
  store.write('clients', list); res.json({ ok: true, client: publicClient(c) });
});
router.post('/api/clients/:id/code', (req, res) => {
  const list = store.read('clients', []), c = list.find(x => x.id === req.params.id);
  if (!c) return res.status(404).json({ ok: false });
  const code = newCode(c); c.pass = null; c.pv = (c.pv || 1) + 1; // stare hasło i sesje przestają działać
  store.write('clients', list);
  const m = sendCode(req, c, code);
  res.json({ ok: true, client: publicClient(c), code, mail: m.text, smtp: mail.enabled() });
});
router.delete('/api/clients/:id', (req, res) => {
  if (cars.all().some(c => c.client === req.params.id)) return res.status(400).json({ ok: false, error: 'Klient ma auta w panelu. Najpierw usuń auta albo przypisz je innemu klientowi.' });
  store.write('clients', store.read('clients', []).filter(c => c.id !== req.params.id)); res.json({ ok: true });
});

/* ---------- panel klientów: auta (osobno od ogłoszeń) ---------- */
cars.mount(router, { baseUrl });
require('./rent').mount(router, json);

/* ---------- zapytania z formularzy ---------- */
router.get('/api/leads', (req, res) => res.json({ ok: true, leads: store.read('leads', []) }));
router.put('/api/leads/:id', json, (req, res) => {
  const list = store.read('leads', []), l = list.find(x => x.id === +req.params.id);
  if (!l) return res.status(404).json({ ok: false });
  if (['nowe', 'w toku', 'zamknięte'].includes(req.body.status)) l.status = req.body.status;
  if (typeof req.body.note === 'string') l.note = req.body.note.slice(0, 3000);
  store.write('leads', list); res.json({ ok: true });
});
router.delete('/api/leads/:id', (req, res) => { store.write('leads', store.read('leads', []).filter(x => x.id !== +req.params.id)); res.json({ ok: true }); });

module.exports = router;
module.exports.isAdmin = isAdmin;
