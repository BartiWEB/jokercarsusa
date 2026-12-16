// Jednorazowe poprawki danych na serwerze (data/ nie jest w repo, więc zmiany w seed/ tam nie trafiają).
// Wykonane migracje zapisują się w data/migrations.json – każda działa tylko raz.
const fs = require('fs');
const path = require('path');
const store = require('./store');

// strona główna: hero bez karty BMW, napis na całą szerokość (uwagi Jokera 2026-12-16)
function heroFull(body) {
  const a = body.indexOf('<div style="flex-basis:380px;position:relative;min-height:440px;max-width:460px">');
  if (a < 0) return body;
  const end = body.indexOf('</section>', a);
  const tail = body.slice(a, end), close = tail.lastIndexOf('</div>'); // zostaje zamknięcie .split
  body = body.slice(0, a) + tail.slice(close) + body.slice(end);
  return body
    .replace('<div style="flex-basis:560px">', '<div style="flex-basis:100%;max-width:1040px">')
    .replace('<h1 class="b-h1" style="margin-top:18px">Twoje auto<br>z USA.<br>', '<h1 class="b-h1" style="margin-top:18px">Twoje auto z USA.<br>')
    .replace('color:#C9D3E2;margin:22px 0 0;max-width:560px', 'color:#C9D3E2;margin:22px 0 0;max-width:720px')
    .replace('<form class="linkf" style="margin-top:28px"', '<form class="linkf" style="margin-top:28px;max-width:720px"');
}

const MIGRATIONS = {
  // auta klientów przeniesione z ogłoszeń do osobnej bazy panelu
  'cars-v1': () => {
    if (store.read('cars', null)) return;
    const PRIV = path.join(store.DIR, 'private');
    const cars = [];
    for (const l of store.read('listings', [])) {
      const p = l.panel; if (!p || !p.client) continue;
      const id = cars.length + 1;
      const move = (kind, list) => (list || []).map(f => {
        const from = path.join(PRIV, String(l.id), kind, f.name), to = path.join(PRIV, 'auta', String(id), kind);
        try { fs.mkdirSync(to, { recursive: true }); fs.copyFileSync(from, path.join(to, f.name)); } catch (e) { /* brak pliku */ }
        return f;
      });
      cars.push({
        id, client: p.client, make: l.make || '', model: l.model || '', title: l.title, vin: p.vin || '', buy: p.buy || '', year: l.year || '',
        engine: l.engine || '', miles: String(l.miles || ''), port: p.port || '', transport: l.transport || 0, container: p.container || '',
        carrier: p.carrier || '', tracking: p.tracking || '', auth: p.auth || '', tr: !!p.tr, ex: !!p.ex, doc: p.doc || 0,
        auction: (l.gallery || []).map(url => ({ url })), port_ph: move('port', p.port_ph), appr: move('appr', p.appr), docs_f: move('docs', p.docs_f),
        created: new Date().toISOString(), updated: new Date().toISOString()
      });
    }
    store.write('cars', cars);
  },
  // wyróżnione auta na sprzedaż są już sprzedane (na starej stronie oznaczone grafiką)
  'sold-featured-v1': () => {
    const list = store.read('listings', []);
    list.forEach(l => { if (l.featured && l.condition === 'sprzedaz') l.sold = true; });
    store.write('listings', list);
  },
  // VIN w ogłoszeniu (widoczny w panelu admina)
  'listing-vin-v1': () => {
    const list = store.read('listings', []);
    list.forEach(l => { if (!l.vin && l.panel && l.panel.vin) l.vin = l.panel.vin; });
    store.write('listings', list);
  },
  'home-hero-v1': () => {
    const pages = store.read('pages', []), h = pages.find(p => p.path === '/');
    if (h) { h.body = heroFull(h.body); store.write('pages', pages); }
  }
};

function run() {
  const done = store.read('migrations', []);
  for (const [name, fn] of Object.entries(MIGRATIONS)) {
    if (done.includes(name)) continue;
    try { fn(); done.push(name); console.log('[migrate]', name); } catch (e) { console.error('[migrate] błąd', name, e.message); }
  }
  store.write('migrations', done);
}

module.exports = { run, heroFull };
