// Panel klientów: auta klientów zapisane osobno od ogłoszeń (data/cars.json).
// Nie pokazują się na stronie www – widzi je tylko admin i klient, do którego auto należy.
const fs = require('fs');
const path = require('path');
const express = require('express');
const store = require('./store');
const S = require('./site');
const files = require('./files');
const zip = require('./zip');
const mail = require('./mail');

const json = express.json({ limit: '1mb' });
const TEXT = ['client', 'make', 'model', 'vin', 'buy', 'year', 'engine', 'port', 'container', 'carrier', 'tracking', 'auth'];
const KEY = { auction: 'auction', port: 'port_ph', appr: 'appr', docs: 'docs_f' };

const all = () => store.read('cars', []);
const title = c => [c.make, c.model].filter(Boolean).join(' ') || 'Auto bez nazwy';

function clean(input, prev = {}) {
  const c = { ...prev };
  for (const k of TEXT) if (input[k] !== undefined) c[k] = String(input[k] ?? '').trim().slice(0, 300);
  for (const k of TEXT) c[k] = c[k] || '';
  for (const k of ['tracking', 'auth']) if (c[k] && !/^https?:\/\//i.test(c[k])) c[k] = 'https://' + c[k];
  c.vin = c.vin.toUpperCase().replace(/\s+/g, '');
  if (input.miles !== undefined) c.miles = String(input.miles).replace(/[^\d]/g, '');
  c.miles = c.miles || '';
  if (input.transport !== undefined) c.transport = Math.max(0, Math.min(5, +input.transport || 0));
  if (input.doc !== undefined) c.doc = Math.max(0, Math.min(S.DOCS.length - 1, +input.doc || 0));
  if (input.tr !== undefined) c.tr = !!input.tr;
  if (input.ex !== undefined) c.ex = !!input.ex;
  c.transport = c.transport || 0; c.doc = c.doc || 0; c.tr = !!c.tr; c.ex = !!c.ex;
  for (const k of Object.values(KEY)) c[k] = Array.isArray(prev[k]) ? prev[k] : [];
  c.title = title(c);
  return c;
}

function notify(req, before, after, baseUrl) {
  // e-mail do klienta, gdy zmieni się etap transportu albo status dokumentów
  if (!after.client) return;
  const k = store.read('clients', []).find(x => x.id === after.client); if (!k || !k.email) return;
  const ch = [];
  if ((before.transport || 0) !== after.transport && after.transport) ch.push(['Transport', S.STATUS[after.transport]]);
  if ((before.doc || 0) !== after.doc) ch.push(['Dokumenty', S.DOCS[after.doc]]);
  if (!ch.length) return;
  const link = baseUrl(req) + '/panel-klienta/';
  mail.send({
    to: k.email, subject: `${after.title}: nowy status – JOKER CARS USA`,
    text: `Dzień dobry ${k.first},\n\nmamy nowy status Twojego auta ${after.title}:\n${ch.map(x => `${x[0]}: ${x[1]}`).join('\n')}\n\nSzczegóły w panelu klienta: ${link}\n\nJOKER CARS USA`,
    html: mail.layout('Nowy status auta', `<p>Dzień dobry ${mail.esc(k.first)},</p><p>mamy nowy status Twojego auta <b>${mail.esc(after.title)}</b>:</p>${mail.table(ch)}<p style="margin-top:18px"><a href="${link}" style="background:#F72723;color:#fff;padding:12px 18px;border-radius:10px;text-decoration:none;font-weight:700">Otwórz panel klienta</a></p>`)
  }, 'status');
}

// pliki auta: zdjęcie z dysku ({name}) albo wklejony link ({url})
const fileUrl = (base, c, kind, f) => f.url || `${base}/plik/${c.id}/${kind}/${encodeURIComponent(f.name)}`;

function mount(router, { baseUrl }) {
  router.get('/api/cars', (req, res) => res.json({ ok: true, cars: all() }));

  router.post('/api/cars', json, (req, res) => {
    const list = all();
    const c = clean(req.body || {}, { id: store.nextId(list), created: new Date().toISOString() });
    c.updated = c.created;
    store.write('cars', [c, ...list]);
    res.json({ ok: true, car: c });
  });

  router.put('/api/cars/:id', json, (req, res) => {
    const list = all(), i = list.findIndex(x => x.id === +req.params.id);
    if (i < 0) return res.status(404).json({ ok: false, error: 'Nie ma takiego auta.' });
    const before = list[i], c = clean(req.body || {}, before);
    c.updated = new Date().toISOString();
    list[i] = c; store.write('cars', list);
    if ((req.body || {}).notify !== false) notify(req, before, c, baseUrl);
    res.json({ ok: true, car: c });
  });

  router.delete('/api/cars/:id', (req, res) => {
    const id = +req.params.id;
    store.write('cars', all().filter(x => x.id !== id));
    files.carRemove(id);
    res.json({ ok: true });
  });

  // wgrywanie zdjęć / dokumentów
  router.post('/api/cars/:id/files/:kind', (req, res, next) => {
    if (!all().some(x => x.id === +req.params.id) || !KEY[req.params.kind]) return res.status(404).json({ ok: false });
    next();
  }, (req, res, next) => files.uploader(r => files.carDir(r.params.id, r.params.kind), 60, req.params.kind === 'docs')(req, res, next), (req, res) => {
    const list = all(), c = list.find(x => x.id === +req.params.id), key = KEY[req.params.kind];
    c[key] = [...(c[key] || []), ...(req.files || []).map(f => ({ name: path.basename(f.path), orig: f.originalname, at: new Date().toISOString(), by: 'biuro' }))];
    c.updated = new Date().toISOString();
    store.write('cars', list);
    res.json({ ok: true, car: c });
  });

  // wklejony link do zdjęcia (np. z aukcji Copart/IAAI)
  router.post('/api/cars/:id/links/:kind', json, (req, res) => {
    const list = all(), c = list.find(x => x.id === +req.params.id), key = KEY[req.params.kind];
    if (!c || !key) return res.status(404).json({ ok: false });
    const urls = String((req.body || {}).urls || '').split(/[\s,]+/).filter(u => /^https?:\/\/\S+$/i.test(u)).slice(0, 60);
    if (!urls.length) return res.status(400).json({ ok: false, error: 'Wklej link zaczynający się od https://' });
    c[key] = [...(c[key] || []), ...urls.map(url => ({ url, at: new Date().toISOString() }))];
    store.write('cars', list);
    res.json({ ok: true, car: c });
  });

  // usunięcie pliku (po nazwie albo po indeksie dla linków)
  router.delete('/api/cars/:id/files/:kind/:i', (req, res) => {
    const list = all(), c = list.find(x => x.id === +req.params.id), key = KEY[req.params.kind];
    if (!c || !key) return res.status(404).json({ ok: false });
    const i = +req.params.i, f = (c[key] || [])[i];
    if (!f) return res.status(404).json({ ok: false });
    c[key].splice(i, 1);
    if (f.name) files.carRm(c.id, req.params.kind, f.name);
    store.write('cars', list);
    res.json({ ok: true, car: c });
  });

  // usuwanie wielu plików naraz: { idx: [0, 3, 5] }
  router.post('/api/cars/:id/files/:kind/usun', json, (req, res) => {
    const list = all(), c = list.find(x => x.id === +req.params.id), key = KEY[req.params.kind];
    if (!c || !key) return res.status(404).json({ ok: false });
    const idx = [...new Set((req.body && req.body.idx || []).map(Number))].filter(i => Number.isInteger(i) && c[key] && c[key][i]).sort((a, b) => b - a);
    for (const i of idx) { const [f] = c[key].splice(i, 1); if (f && f.name) files.carRm(c.id, req.params.kind, f.name); }
    store.write('cars', list);
    res.json({ ok: true, car: c, removed: idx.length });
  });

  // kolejność zdjęć (pierwsze = okładka karty u klienta)
  router.put('/api/cars/:id/order/:kind', json, (req, res) => {
    const list = all(), c = list.find(x => x.id === +req.params.id), key = KEY[req.params.kind];
    if (!c || !key) return res.status(404).json({ ok: false });
    const order = (req.body || {}).order || [], cur = c[key] || [];
    if (order.length !== cur.length) return res.status(400).json({ ok: false });
    c[key] = order.map(i => cur[+i]).filter(Boolean);
    store.write('cars', list);
    res.json({ ok: true, car: c });
  });

  router.get('/api/cars/:id/plik/:kind/:name', (req, res) => {
    const c = all().find(x => x.id === +req.params.id);
    if (!c || !KEY[req.params.kind]) return res.status(404).end();
    const f = (c[KEY[req.params.kind]] || []).find(x => x.name === req.params.name) || {}, fp = files.carPath(c.id, req.params.kind, req.params.name), done = err => err && !res.headersSent && res.status(404).end();
    if (req.query.pobierz !== undefined) return res.download(fp, f.orig || req.params.name, done);
    sendImg(req, res, fp, done);
  });
  router.get('/api/cars/:id/zip/:kind', (req, res) => sendZip(res, all().find(x => x.id === +req.params.id), req.params.kind));
}

// zdjęcie albo jego miniatura (?t=1, gdy istnieje); nazwy plików są unikalne, więc przeglądarka może je trzymać w pamięci
function sendImg(req, res, fp, done) {
  res.set('Cache-Control', 'private, max-age=604800');
  if (req.query.t !== undefined && fs.existsSync(fp + '.t.jpg')) return res.sendFile(fp + '.t.jpg', done);
  res.sendFile(fp, done);
}

function sendZip(res, c, kind) {
  const key = KEY[kind];
  if (!c || !key) return res.status(404).end();
  const list = (c[key] || []).filter(f => f.name).map((f, i) => ({ name: `${String(i + 1).padStart(2, '0')}-${f.name}`, path: files.carPath(c.id, kind, f.name) }));
  const label = { auction: 'zdjecia-z-aukcji', port: 'zdjecia-z-portu', appr: 'zdjecia-do-wyceny', docs: 'dokumenty' }[kind];
  res.set({ 'Content-Type': 'application/zip', 'Content-Disposition': `attachment; filename="${label}-${S.slugify(c.vin || c.title)}.zip"` }).send(zip.build(list));
}

module.exports = { sendImg, mount, all, KEY, sendZip, fileUrl, title };
