// Panel klienta /panel-klienta/: logowanie e-mail + hasło lub kod jednorazowy, własne hasło (nie wygasa),
// tylko własne auta, zdjęcia do rzeczoznawcy (min. 20), pobieranie zdjęć z portu. Dane osobowe tylko po zalogowaniu (RODO).
const fs = require('fs');
const path = require('path');
const express = require('express');
const auth = require('./auth');
const store = require('./store');
const S = require('./site');
const files = require('./files');
const zip = require('./zip');
const mail = require('./mail');
const CARS = require('./cars');

const router = express.Router();
const form = express.urlencoded({ extended: false, limit: '10kb' });
const MIN_FOTO = 20;
const baseUrl = req => process.env.SITE_URL ? process.env.SITE_URL.replace(/\/+$/, '') : `${req.protocol}://${req.get('host')}`;

router.use((req, res, next) => {
  res.set({ 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' });
  const s = auth.getSession(req, 'jc_client');
  const c = s && store.read('clients', []).find(x => x.id === s.id && (x.pv || 1) === s.pv);
  req.client = c || null; req.mustSet = !!(s && s.set);
  res.locals.kl = req.client; res.locals.panelCss = true; res.locals.noFab = true;
  res.locals.page = { title: 'Panel klienta – JOKER CARS USA', desc: 'Panel klienta JOKER CARS USA – status transportu auta, dokumenty i zdjęcia.', noindex: true };
  next();
});

const myCars = c => CARS.all().filter(a => a.client === c.id);
const owns = (req, id) => {
  if (auth.getSession(req, 'jc_admin')) return CARS.all().find(a => a.id === +id);
  return req.client && myCars(req.client).find(a => a.id === +id);
};
const view = (res, name, data = {}) => res.render('panel/' + name, data);

router.get('/', (req, res) => {
  if (!req.client) return view(res, 'login', { msg: req.query.msg || '', email: '' });
  if (req.mustSet) return res.redirect('/panel-klienta/haslo/');
  const cars = myCars(req.client);
  const idx = cars.findIndex(l => l.id === +req.query.auto), sel = idx >= 0 ? idx : cars.length === 1 ? 0 : -1;
  view(res, 'dashboard', { cars, sel, MIN_FOTO, msg: req.query.msg || '' });
});

// samoodświeżanie panelu: sygnatura aut klienta (zmiana statusu, nowe zdjęcia, dokumenty)
router.get('/stan/', (req, res) => {
  if (!req.client || req.mustSet) return res.status(401).json({ ok: false });
  const sig = myCars(req.client).map(a => a.id + '.' + (a.updated || '') + '.' + ['auction', 'port', 'appr', 'docs'].map(k => (a[k] || []).length).join('.')).join('|');
  res.json({ ok: true, sig: require('crypto').createHash('sha1').update(sig).digest('hex').slice(0, 12) });
});

// link z maila: od razu ekran ustawiania hasła (kod nie jest zużywany, dopóki klient nie ustawi hasła)
router.get('/aktywuj/', (req, res) => {
  const email = String(req.query.e || '').trim().toLowerCase(), k = String(req.query.k || '').trim().toUpperCase();
  if (auth.tooMany(req.ip)) return view(res.status(429), 'login', { msg: 'Za dużo prób. Spróbuj ponownie za 15 minut.', email });
  const c = store.read('clients', []).find(x => x.email === email);
  if (c && c.otp && c.otpExp > Date.now() && auth.verify(k, c.otp)) {
    auth.ok(req.ip); auth.setSession(res, 'jc_client', { id: c.id, pv: c.pv || 1, set: 1 }, 1);
    return res.redirect('/panel-klienta/haslo/');
  }
  auth.failed(req.ip);
  view(res, 'login', { msg: c && c.pass && !c.otp ? 'Hasło jest już ustawione – zaloguj się e-mailem i swoim hasłem.' : 'Link wygasł lub jest nieaktualny. Kliknij „Nie pamiętam hasła”, wyślemy nowy.', email });
});

router.post('/zaloguj/', form, (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase(), pw = String(req.body.haslo || '').trim();
  const fail = m => view(res.status(401), 'login', { msg: m, email });
  if (auth.tooMany(req.ip)) return fail('Za dużo prób. Spróbuj ponownie za 15 minut.');
  const list = store.read('clients', []), c = list.find(x => x.email === email);
  if (!email || !pw) return fail('Wpisz e-mail i hasło lub kod z maila.');
  if (c && c.pass && auth.verify(pw, c.pass)) {
    auth.ok(req.ip); auth.setSession(res, 'jc_client', { id: c.id, pv: c.pv || 1 }, 90);
    return res.redirect('/panel-klienta/');
  }
  if (c && c.otp && c.otpExp > Date.now() && auth.verify(pw.toUpperCase(), c.otp)) {
    auth.ok(req.ip); auth.setSession(res, 'jc_client', { id: c.id, pv: c.pv || 1, set: 1 }, 1);
    return res.redirect('/panel-klienta/haslo/');
  }
  auth.failed(req.ip);
  fail(c && c.otp && c.otpExp <= Date.now() ? 'Kod wygasł. Kliknij „Nie pamiętam hasła”, wyślemy nowy.' : 'Nieprawidłowy e-mail, hasło lub kod.');
});

router.get('/haslo/', (req, res) => req.client ? view(res, 'password', { msg: '' }) : res.redirect('/panel-klienta/'));
router.post('/haslo/', form, (req, res) => {
  if (!req.client) return res.redirect('/panel-klienta/');
  const a = String(req.body.a || ''), b = String(req.body.b || '');
  if (a.length < 8) return view(res, 'password', { msg: 'Hasło musi mieć co najmniej 8 znaków.' });
  if (a !== b) return view(res, 'password', { msg: 'Hasła nie są takie same.' });
  const list = store.read('clients', []), c = list.find(x => x.id === req.client.id);
  c.pass = auth.hash(a); c.otp = null; c.otpExp = null; c.pv = (c.pv || 1) + 1; c.activated = c.activated || new Date().toISOString();
  store.write('clients', list);
  auth.setSession(res, 'jc_client', { id: c.id, pv: c.pv }, 90);
  res.redirect('/panel-klienta/?msg=' + encodeURIComponent('Hasło zapisane. Od teraz logujesz się e-mailem i tym hasłem.'));
});

router.post('/przypomnij/', form, (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const list = store.read('clients', []), c = list.find(x => x.email === email);
  if (c && !auth.tooMany(req.ip)) {
    auth.failed(req.ip); // liczy się do limitu, żeby nie zasypać skrzynki
    const code = auth.otp(); c.otp = auth.hash(code); c.otpExp = Date.now() + 2 * 864e5; store.write('clients', list);
    const link = baseUrl(req) + '/panel-klienta/aktywuj/?e=' + encodeURIComponent(c.email) + '&k=' + code;
    mail.send({ to: c.email, subject: 'Kod do panelu klienta JOKER CARS USA',
      text: `Dzień dobry ${c.first},\n\nKliknij link i ustaw nowe hasło: ${link}\n(albo zaloguj się kodem jednorazowym: ${code})\n Kod jest ważny 48 godzin.\n\nJeśli to nie Ty, zignoruj tę wiadomość.\n\nJOKER CARS USA`,
      html: mail.layout('Kod do panelu', `<p>Dzień dobry ${mail.esc(c.first)},</p>${mail.table([['Kod jednorazowy', code]])}<p style="margin-top:18px"><a href="${link}" style="background:#F72723;color:#fff;padding:12px 18px;border-radius:10px;text-decoration:none;font-weight:700">Ustaw nowe hasło</a></p><p>Kod jest ważny 48 godzin.</p><p style="color:#5B6B82;font-size:13px">Jeśli to nie Ty, zignoruj tę wiadomość.</p>`) }, 'przypomnij');
  }
  view(res, 'login', { msg: 'Jeśli konto istnieje, wysłaliśmy kod na podany e-mail.', email, info: true });
});

router.get('/wyloguj/', (req, res) => { auth.clearSession(res, 'jc_client'); res.redirect('/panel-klienta/'); });

/* ---------- pliki prywatne (tylko właściciel auta albo admin) ---------- */
router.get('/plik/:id/:kind/:name', (req, res) => {
  const a = owns(req, req.params.id), key = CARS.KEY[req.params.kind];
  const f = a && key && (a[key] || []).find(x => x.name === req.params.name);
  if (!f) return res.status(404).end();
  const fp = files.carPath(a.id, req.params.kind, req.params.name), done = err => err && !res.headersSent && res.status(404).end();
  if (req.query.pobierz !== undefined) return res.download(fp, f.orig || f.name, done);
  CARS.sendImg(req, res, fp, done);
});
router.get('/zip/:id/:kind', (req, res) => CARS.sendZip(res, owns(req, req.params.id), req.params.kind));

/* ---------- zdjęcia do wyceny rzeczoznawcy (wgrywa klient) ---------- */
router.post('/zdjecia/:id/', (req, res, next) => {
  if (!req.client || !owns(req, req.params.id)) return res.status(403).end();
  files.uploader(r => files.carDir(r.params.id, 'appr'), 60)(req, res, err => {
    if (err) { const m = 'Nie udało się wgrać zdjęć (max 15 MB na zdjęcie, 60 naraz).'; if (req.get('X-Requested-With') === 'fetch') return res.status(400).json({ ok: false, msg: m }); return res.redirect(`/panel-klienta/?auto=${+req.params.id}&msg=` + encodeURIComponent(m) + '#rz'); }
    const list = CARS.all(), a = list.find(x => x.id === +req.params.id);
    const added = (req.files || []).map(f => ({ name: path.basename(f.path), orig: f.originalname, at: new Date().toISOString(), by: 'klient' }));
    a.appr = [...(a.appr || []), ...added];
    store.write('cars', list);
    const n = a.appr.length;
    if (added.length && n >= MIN_FOTO && n - added.length < MIN_FOTO) {
      mail.send({ to: mail.TO(), subject: `Komplet zdjęć do rzeczoznawcy: ${a.title} (${n})`, text: `Klient ${req.client.first} ${req.client.last} wgrał ${n} zdjęć do wyceny rzeczoznawcy dla ${a.title} (VIN ${a.vin || '—'}). Pobierz w panelu admina.` }, 'rzeczoznawca');
    }
    const msg = added.length ? `Dodano ${added.length} zdj. (${n}/${MIN_FOTO})` : 'Nie wybrano zdjęć (dozwolone JPG, PNG, WEBP, HEIC).';
    if (req.get('X-Requested-With') === 'fetch') return res.json({ ok: true, msg });
    res.redirect(`/panel-klienta/?auto=${a.id}&msg=` + encodeURIComponent(msg) + '#rz');
  });
});
router.post('/zdjecia/:id/usun/', form, (req, res) => {
  if (!req.client || !owns(req, req.params.id)) return res.status(403).end();
  const list = CARS.all(), a = list.find(x => x.id === +req.params.id);
  const names = new Set([].concat(req.body.name || []).map(String));
  // klient usuwa tylko swoje zdjęcia (nie te wgrane przez biuro)
  const del = (a.appr || []).filter(x => x.name && x.by !== 'biuro' && names.has(x.name));
  if (del.length) {
    a.appr = a.appr.filter(x => !del.includes(x));
    del.forEach(f => files.carRm(a.id, 'appr', f.name));
    store.write('cars', list);
  }
  if (req.get('X-Requested-With') === 'fetch') return res.json({ ok: true, removed: del.length });
  res.redirect(`/panel-klienta/?auto=${a.id}`);
});

module.exports = router;
