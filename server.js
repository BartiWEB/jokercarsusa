'use strict';
const path = require('path');
// .env zawsze z folderu aplikacji (na hostingu katalog roboczy bywa inny)
require('dotenv').config({ path: path.join(__dirname, '.env') });

const fs = require('fs');
const express = require('express');
const compression = require('compression');
const S = require('./lib/site');
const store = require('./lib/store');
require('./lib/migrate').run();
const auth = require('./lib/auth');
const mail = require('./lib/mail');

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';
const baseUrl = req => process.env.SITE_URL ? process.env.SITE_URL.replace(/\/+$/, '') : `${req.protocol}://${req.get('host')}`;

/* ---------- konfiguracja Express ---------- */
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.set('trust proxy', 1);
app.disable('x-powered-by');
if (isProd) app.set('view cache', true);

app.use(compression());
app.use((req, res, next) => {
  res.set({ 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin', 'X-Frame-Options': 'SAMEORIGIN',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()', 'Cross-Origin-Opener-Policy': 'same-origin' });
  if (req.secure) res.set('Strict-Transport-Security', 'max-age=15552000');
  if (noIndexHost(req)) res.set('X-Robots-Tag', 'noindex, nofollow');
  next();
});
app.use(auth.sameOrigin);

// prywatne zdjęcia klientów (z portu, do rzeczoznawcy) NIE są w public/ – serwuje je panel po zalogowaniu
app.use(express.static(path.join(__dirname, 'public'), { maxAge: isProd ? '7d' : 0, etag: true }));

// wersja plików CSS/JS w adresie (?v=...) – po zmianie przeglądarka pobiera świeże pliki
const assetFiles = ['site.css', 'site.js', 'panel.css', 'cms-edit.js', 'rent.js', 'google.js'].map(f => path.join(__dirname, 'public/assets', f));
const assetVersion = () => Math.max(...assetFiles.map(f => { try { return fs.statSync(f).mtimeMs; } catch { return 0; } })).toString(36).replace('.', '');
const prodVersion = assetVersion();

app.use((req, res, next) => {
  Object.assign(res.locals, {
    v: isProd ? prodVersion : assetVersion(), site: S.settings(), NAV: S.NAV, STATUS: S.STATUS, DOCS: S.DOCS,
    statusColor: S.statusColor, fmtNum: S.fmtNum, fmtPrice: S.fmtPrice, path: req.path,
    isAdmin: !!auth.getSession(req, 'jc_admin'),
    soldSlugs: S.published().filter(l => l.sold).map(l => l.slug)
  });
  next();
});

/* ---------- panel admina i panel klienta ---------- */
app.use('/admin', require('./lib/admin'));
app.use('/panel-klienta', require('./lib/panel'));

/* ---------- formularze ze strony → e-mail do biura + zakładka Zapytania w panelu ---------- */
const hits = new Map();
function rateLimited(ip) {
  const now = Date.now(), list = (hits.get(ip) || []).filter(t => now - t < 10 * 60e3);
  list.push(now); hits.set(ip, list);
  return list.length > 6;
}
setInterval(() => { const now = Date.now(); for (const [ip, l] of hits) if (!l.some(t => now - t < 10 * 60e3)) hits.delete(ip); }, 10 * 60e3).unref();
const clip = (s, n) => String(s ?? '').trim().slice(0, n);
const RENT = require('./lib/rent');

// kalendarz wypożyczalni: zajęte terminy (bez danych osobowych)
// ocena i opinie Google (pobierane przez serwer co 12 h, patrz lib/google.js)
const GOOGLE = require('./lib/google');
app.get('/api/opinie', (req, res) => { res.set('Cache-Control', 'public, max-age=600'); res.json(GOOGLE.get() || { rating: null }); });
setTimeout(() => GOOGLE.get(), 5000).unref();
app.get('/api/terminy', (req, res) => { res.set('Cache-Control', 'no-store'); res.json(RENT.publicBusy()); });

app.post('/api/formularz', express.json({ limit: '30kb' }), async (req, res) => {
  const b = req.body || {};
  if (b.hp) return res.json({ ok: true }); // pole-pułapka na boty
  if (rateLimited(req.ip)) return res.status(429).json({ ok: false, error: 'Zbyt wiele zapytań. Odczekaj chwilę.' });
  const fields = (Array.isArray(b.fields) ? b.fields : []).slice(0, 40)
    .map(f => [clip(f && f[0], 80), clip(f && f[1], 3000)]).filter(f => f[0] && f[1]);
  if (!fields.length) return res.status(400).json({ ok: false, error: 'Pusty formularz.' });
  let rent;
  if (b.rent) {
    const item = RENT.itemOf(b.rent.item), from = String(b.rent.from || ''), to = String(b.rent.to || '');
    if (!item || !RENT.RE.test(from) || !RENT.RE.test(to) || to <= from) return res.status(400).json({ ok: false, error: 'Wybierz termin w kalendarzu.' });
    if (from < RENT.nowPL().slice(0, 13)) return res.status(400).json({ ok: false, error: 'Ten termin już minął.' });
    if (RENT.overlaps(item, from, to)) return res.status(409).json({ ok: false, error: 'Ten termin jest już zajęty. Wybierz inny.' });
    rent = { item, from, to };
  }
  const email = (fields.find(f => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f[1])) || [])[1] || '';
  const lead = { id: Date.now(), at: new Date().toISOString(), form: (clip(b.form, 120) || 'Formularz') + (rent ? ' – ' + RENT.ITEMS[rent.item] : ''), page: clip(b.page, 200), fields, status: 'nowe', note: '', rent };
  const leads = store.read('leads', []);
  store.write('leads', [lead, ...leads].slice(0, 2000));
  res.json({ ok: true });
  mail.send({
    to: mail.TO(), replyTo: email || undefined,
    subject: `${lead.form} – nowe zgłoszenie ze strony`,
    text: fields.map(f => `${f[0]}: ${f[1]}`).join('\n') + `\n\nStrona: ${baseUrl(req)}${lead.page}`,
    html: mail.layout(lead.form, mail.table(fields), `Wysłano ze strony ${mail.esc(baseUrl(req) + lead.page)}. Wszystkie zgłoszenia: panel → Zapytania.`)
  }, 'formularz');
});

/* ---------- strony z treścią (edytowalne w panelu) ---------- */
function bodyTypes() {
  // kafelki „Wybierz typ pojazdu”: stała kolejność + liczba opublikowanych aut danego typu
  const cnt = {};
  S.published().forEach(l => { const t = l.type || l.category; if (t) cnt[t] = (cnt[t] || 0) + 1; });
  const base = ['SUV', 'Sedan', 'Kombi', 'Coupe', 'Cabrio', 'Hatchback', 'Pickup'];
  return [...base, ...Object.keys(cnt).filter(t => !base.includes(t))].map(t => [t, cnt[t] || 0]);
}

function homeCars() {
  // strona główna: najpierw wyróżnione auta na sprzedaż, potem najnowsze auta klientów (max 8)
  const pub = S.published().sort(S.sortNewest);
  const pick = [...pub.filter(l => l.condition === 'sprzedaz' && l.featured), ...pub.filter(l => l.condition === 'klienci')].slice(0, 8);
  return pick.map(l => [l.title, l.miles ? S.fmtNum(l.miles) + ' mi' : '', l.sold ? 'Sprzedane' : l.condition === 'sprzedaz' ? (S.fmtPrice(l.price) || 'Zapytaj o cenę') : 'Auto klienta',
    l.sold ? 'SPRZEDANE' : l.featured ? 'WYRÓŻNIONY' : l.condition === 'sprzedaz' ? 'NA SPRZEDAŻ' : 'SPROWADZONE', l.condition === 'sprzedaz', S.cover(l), `/listing/${l.slug}/`, +l.transport || 0]);
}

function meta(req, page, extra = {}) {
  return { ...page, canonical: baseUrl(req) + (page.path || req.path), ogImage: page.ogImage || baseUrl(req) + '/assets/car1.jpg', ...extra };
}

const strip = h => String(h || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
function faqLd(body) {
  // pytania FAQ z treści strony (details/summary) → FAQPage dla Google i asystentów AI
  const qa = [];
  String(body || '').replace(/<details[^>]*>\s*<summary[^>]*>([\s\S]*?)<\/summary>([\s\S]*?)<\/details>/g, (m, q, a) => {
    q = strip(String(q).replace(/<span class="cat">[\s\S]*?<\/span>/, '')); a = strip(a);
    if (q && a) qa.push({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } });
  });
  return qa.length ? { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: qa } : null;
}
function crumbsLd(req, items) {
  return { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [['Strona główna', '/'], ...items].map(([name, u], i) => ({ '@type': 'ListItem', position: i + 1, name, item: baseUrl(req) + u })) };
}
const noIndexHost = req => process.env.NOINDEX === '1' || /^nowa\./i.test(req.hostname || '');
function jsonLdOrg(req) {
  const s = S.settings();
  return {
    '@context': 'https://schema.org', '@type': 'AutoDealer', name: 'JOKER CARS USA', url: baseUrl(req), telephone: s.phone, email: s.email,
    address: { '@type': 'PostalAddress', streetAddress: s.address, addressLocality: 'Rzeszów', postalCode: (s.city.match(/\d{2}-\d{3}/) || [''])[0], addressCountry: 'PL' },
    openingHours: 'Mo-Fr 08:30-17:30', image: baseUrl(req) + '/assets/logo.png'
  };
}

app.get('/samochody-na-sprzedaz/', (req, res) => {
  const p = S.pageByPath('/samochody-na-sprzedaz/') || { title: 'Oferta samochodów', body: '' };
  const cars = S.published().sort(S.sortNewest).map(l => ({
    slug: l.slug, title: l.title, k: l.condition, type: l.type || l.category, miles: +l.miles || 0, milesTxt: S.fmtNum(l.miles), fuel: l.fuel, gearbox: l.gearbox,
    price: l.price, priceTxt: l.sold ? 'Sprzedane' : l.condition === 'sprzedaz' ? S.fmtPrice(l.price) : '', sold: !!l.sold, st: +l.transport || 0, img: S.cover(l), featured: !!l.featured
  }));
  res.render('offer', { page: meta(req, { ...p, title: p.title + ' – JOKER CARS USA', path: '/samochody-na-sprzedaz/' }), cars });
});

app.get('/listing/:slug/', (req, res, next) => {
  const l = S.bySlug(req.params.slug);
  const admin = res.locals.isAdmin;
  if (!l || (l.status !== 'publish' && !admin)) return next();
  const specs = [['Rok', l.year], ['Przebieg', l.miles ? `${S.fmtNum(l.miles)} mil (${S.fmtNum(Math.round(l.miles * 1.609))} km)` : ''], ['Silnik', l.engine], ['Moc', l.power],
    ['Cylindry', l.cylinders], ['Paliwo', l.fuel], ['Skrzynia', l.gearbox], ['Napęd', l.drive], ['Nadwozie', [l.type || l.category, l.doors ? l.doors + ' drzwi' : ''].filter(Boolean).join(', ')],
    ['Kolor', l.color], ['Marka', l.make], ['Model', l.model], ...(l.extra || [])].filter(x => x[1]);
  const desc = `${l.title}${l.year ? ' ' + l.year : ''}${l.miles ? ', ' + S.fmtNum(l.miles) + ' mil' : ''}` + (l.condition === 'sprzedaz' ? (l.price ? ` – na sprzedaż za ${S.fmtPrice(l.price)} pod dom.` : ' – na sprzedaż.') : ' – auto sprowadzone z USA dla klienta JOKER CARS USA.');
  const car = { '@context': 'https://schema.org', '@type': 'Car', name: l.title, brand: l.make, model: l.model, vehicleModelDate: l.year || undefined, image: l.gallery.filter(g => /^https?:/.test(g)).slice(0, 5),
    mileageFromOdometer: l.miles ? { '@type': 'QuantitativeValue', value: +l.miles, unitCode: 'SMI' } : undefined,
    offers: l.condition === 'sprzedaz' && +l.price ? { '@type': 'Offer', price: +l.price, priceCurrency: 'PLN', availability: l.sold ? 'https://schema.org/SoldOut' : 'https://schema.org/InStock' } : undefined };
  if (l.status !== 'publish') res.set('X-Robots-Tag', 'noindex');
  const views = admin ? require('./lib/views').get(l.slug) : require('./lib/views').hit(req, l.slug);
  const img = S.cover(l); res.render('listing', { views, page: meta(req, { title: `${l.title} – JOKER CARS USA`, desc, path: `/listing/${l.slug}/`, jsonld: [car, crumbsLd(req, [['Oferta', '/samochody-na-sprzedaz/'], [l.title, `/listing/${l.slug}/`]])], ogImage: /^https?:/.test(img) ? img : img ? baseUrl(req) + img : undefined, noindex: l.status !== 'publish' }), car: l, specs });
});

app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api/') || /\.[a-z0-9]+$/i.test(req.path)) return next();
  const p = S.pageByPath(req.path);
  if (!p) {
    if (!req.path.endsWith('/') && (S.pageByPath(req.path + '/') || /^\/(listing\/[^/]+|samochody-na-sprzedaz|panel-klienta)$/.test(req.path)))
      return res.redirect(301, req.path + '/' + req.originalUrl.slice(req.path.length));
    return next();
  }
  const editMode = res.locals.isAdmin && req.query.edytuj === '1';
  const home = p.path === '/';
  const page = meta(req, {
    ...p, editable: true,
    title: home ? p.title : `${p.title} – JOKER CARS USA`,
    script: home ? String(p.script || '').replace('__CARS__', JSON.stringify(homeCars()).replace(/</g, '\\u003c')).replace('__TYPES__', JSON.stringify(bodyTypes()).replace(/</g, '\\u003c')) : p.script,
    jsonld: [home || p.path === '/kontakt/' ? jsonLdOrg(req) : null, home ? null : crumbsLd(req, [...(p.path.startsWith('/import-z-usa/') && p.path !== '/import-z-usa/' ? [['Import z USA', '/import-z-usa/']] : []), [p.title, p.path]]), faqLd(p.body)].filter(Boolean),
    head: p.head || ''
  });
  if (editMode) res.set('Cache-Control', 'no-store');
  res.render('page', { page, editMode, noLoader: editMode });
});

/* ---------- Google ---------- */
app.get('/robots.txt', (req, res) => res.type('text/plain').send(noIndexHost(req)
  ? 'User-agent: *\nDisallow: /\n' // wersja testowa (nowa.…) – nie indeksujemy, żeby nie dublować obecnej strony
  : `User-agent: *\nDisallow: /admin/\nDisallow: /panel-klienta/\nDisallow: /api/\nAllow: /\n\nSitemap: ${baseUrl(req)}/sitemap.xml\n`));
// llms.txt – skrót dla asystentów AI (ChatGPT, Perplexity, Gemini)
app.get('/llms.txt', (req, res) => {
  const b = baseUrl(req), s = S.settings();
  res.type('text/plain; charset=utf-8').send(`# JOKER CARS USA\n\n> Import samochodów z USA i Kanady (aukcje Copart, IAAI, Manheim) do Polski – licytacja, transport, odprawa celna, akcyza, tłumaczenia i rejestracja. Siedziba: ${s.address}, ${s.city}. Wypożyczalnia lawet i busa 9-osobowego w Rzeszowie.\n\nKontakt: ${s.phone}, ${s.email}. Godziny: ${s.hours || 'Pn–Pt 08:30–17:30'}.\n\n## Najważniejsze strony\n${S.pages().filter(p => !['/polityka-prywatnosci/', '/regulamin/'].includes(p.path)).map(p => `- [${p.title}](${b}${p.path}): ${p.desc || ''}`).join('\n')}\n- [Oferta aut](${b}/samochody-na-sprzedaz/): auta na sprzedaż i auta sprowadzone dla klientów\n`);
});
app.get('/sitemap.xml', (req, res) => {
  const b = baseUrl(req);
  const lm = {}; S.published().forEach(l => { if (l.posted) lm[`/listing/${l.slug}/`] = String(l.posted).slice(0, 10); });
  const urls = [...S.pages().filter(p => !p.noindex).map(p => p.path), '/samochody-na-sprzedaz/', ...S.published().map(l => `/listing/${l.slug}/`)];
  res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${[...new Set(urls)].map(u => `<url><loc>${b}${u}</loc>${lm[u] ? `<lastmod>${lm[u]}</lastmod>` : ''}</url>`).join('\n')}\n</urlset>`);
});
app.get('/health', (req, res) => res.set('Cache-Control', 'no-store').json({ ok: true, time: new Date().toISOString() }));

/* ---------- 404 ---------- */
app.use((req, res) => res.status(404).render('notfound', { page: { title: 'Nie znaleziono strony – JOKER CARS USA', desc: 'Tej strony nie ma albo zmieniła adres.', noindex: true } }));
app.use((err, req, res, next) => { console.error(err); res.status(500).send('Błąd serwera. Spróbuj ponownie za chwilę.'); });

store.pruneBackups();
app.listen(PORT, () => {
  console.log(`JOKER CARS USA działa na http://localhost:${PORT}`);
  console.log(process.env.ADMIN_PASSWORD ? `Panel: http://localhost:${PORT}/admin/` : 'Uwaga: brak ADMIN_PASSWORD w .env – panel /admin jest wyłączony.');
  if (!mail.enabled()) console.log('Uwaga: brak SMTP_HOST w .env – maile tylko w logu.');
});
