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

// strona główna: typy nadwozia liczone z ogłoszeń (zamiast wpisanych na sztywno), z Kombi
function bodyTypes(script) {
  return script
    .replace("$('bodies').innerHTML=[['SUV',42],['Sedan',38],['Coupe',11],['Cabrio',6],['Hatchback',4],['Pickup',1]].map(", "$('bodies').innerHTML=__TYPES__.map(")
    .replace('<a class="card" href="#a" style="background:#F3F6FA;border:0;padding:18px;gap:12px">', '<a class="card" href="/samochody-na-sprzedaz/?typ=${encodeURIComponent(n)}" style="background:#F3F6FA;border:0;padding:18px;gap:12px">')
    .replace('font-weight:600">${c} aut</span>', 'font-weight:600">${c ? c + \' aut\' : \'sprowadzimy\'}</span>');
}

// 7 kafelków typów w jednym rzędzie na desktopie
function typesGrid(body) {
  return body.replace('grid-template-columns:repeat(auto-fit,minmax(min(160px,46%),1fr))"></div>', 'grid-template-columns:repeat(auto-fit,minmax(min(140px,46%),1fr))"></div>');
}

function typesTile(script) {
  return script.replace('<div style="display:flex;justify-content:space-between;align-items:baseline"><b style="font:800 17px Montserrat,sans-serif">${n}</b>', '<div style="display:flex;flex-direction:column;gap:2px"><b style="font:800 17px Montserrat,sans-serif">${n}</b>');
}

// wypożyczalnia: kalendarz terminów zamiast pól daty, przyciski „Zarezerwuj” → formularz
function rentPage(p) {
  let b = p.body || '';
  b = b.replace('<a class="btn red shine" href="tel:+48601949231">Zarezerwuj: 601 949 231</a>', '<a class="btn red shine" href="#rezerwacja">Zarezerwuj termin</a>');
  const pair = '<a class="btn red" href="tel:+48601949231">Zarezerwuj</a><a class="btn ghost" href="#rezerwacja">Zapytaj o termin</a>';
  let n = 0;
  b = b.split(pair).map((x, i, a) => i < a.length - 1 ? x + `<a class="btn red" href="#rezerwacja" data-rent="${n++ ? 'bus' : 'laweta'}">Zarezerwuj termin</a><a class="btn ghost" href="tel:+48601949231">Zadzwoń: 601 949 231</a>` : x).join('');
  b = b.replace('<form class="form rv" data-demo="Dziękujemy! Potwierdzimy termin telefonicznie.">', '<form class="form rv" data-form="Rezerwacja – Joker Rent" data-demo="Dziękujemy! Sprawdzimy termin i oddzwonimy z potwierdzeniem.">')
    .replace('<label class="full">Co chcesz wynająć?<select required>', '<label class="full">Co chcesz wynająć?<select id="rentItem" required>')
    .replace('<label>Od<input type="date" id="dOd" required></label><label>Do<input type="date" id="dDo" required></label>', '<div class="full" id="rentCal"></div>');
  p.body = b;
  if (/dOd/.test(p.script || '')) p.script = '';
  return p;
}

// kreator wyceny: pełna lista typów nadwozia (z Kombi)
function wizardTypes(script) {
  return script.replace("opts($('cwTyp_b'),['SUV','Sedan','Coupe','Pickup','Cabrio','Nie wiem'],0);", "opts($('cwTyp_b'),['SUV','Sedan','Kombi','Coupe','Cabrio','Hatchback','Pickup','Nie wiem'],0);");
}

// strona główna: menu mobilne obsługuje site.js – podwójny handler zamykał menu od razu
function homeBurger(script) {
  return script.replace("document.querySelectorAll('[data-menu]').forEach(b=>b.onclick=()=>$(b.dataset.menu).classList.toggle('open'));", '');
}

function homeWant(script) {
  return script.replace('<a class="btn red" href="#wycenaC_b" style="width:auto;padding:0 8px;min-height:44px;font-weight:800">Chcę takie</a>',
    '<a class="btn red" href="${c[6]}#zapytanie" style="width:auto;padding:0 8px;min-height:44px;font-weight:800">Chcę takie</a>');
}
function homeGoogle(body) {
  return body.replace('line-height:1;flex:none">4,8</b>', 'line-height:1;flex:none" id="gRate">4,8</b>')
    .replace('ponad 160 opinii · aktualizowane', '<span id="gCount">ponad 160 opinii</span> · aktualizowane');
}
function homeLinks(body) {
  return body
    .replace('<a href="#b" style="display:block;background:var(--r)', '<a href="#wycenaC_b" style="display:block;background:var(--r)')
    .replace(`onsubmit="event.preventDefault();this.querySelector('button').textContent='Dziękujemy! Oddzwonimy'"`,
      `onsubmit="event.preventDefault();var l=document.getElementById('cwLink_b');if(l)l.value=document.getElementById('lnk').value;document.getElementById('wycenaC_b').scrollIntoView({behavior:'smooth'})"`);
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
  'home-types-v1': () => {
    const pages = store.read('pages', []), h = pages.find(p => p.path === '/');
    if (h) { h.script = bodyTypes(h.script || ''); store.write('pages', pages); }
  },
  'home-types-grid-v1': () => {
    const pages = store.read('pages', []), h = pages.find(p => p.path === '/');
    if (h) { h.body = typesGrid(h.body || ''); h.script = typesTile(h.script || ''); store.write('pages', pages); }
  },
  'home-wizard-types-v1': () => {
    const pages = store.read('pages', []), h = pages.find(p => p.path === '/');
    if (h) { h.script = wizardTypes(h.script || ''); store.write('pages', pages); }
  },
  'home-want-v1': () => {
    const pages = store.read('pages', []), h = pages.find(p => p.path === '/');
    if (h) { h.script = homeWant(h.script || ''); store.write('pages', pages); }
  },
  'home-google-v1': () => {
    const pages = store.read('pages', []), h = pages.find(p => p.path === '/');
    if (h && !h.body.includes('id="gRate"')) { h.body = homeGoogle(h.body || ''); store.write('pages', pages); }
  },
  'home-links-v1': () => {
    const pages = store.read('pages', []), h = pages.find(p => p.path === '/');
    if (h) { h.body = homeLinks(h.body || ''); store.write('pages', pages); }
  },
  'home-burger-v1': () => {
    const pages = store.read('pages', []), h = pages.find(p => p.path === '/');
    if (h) { h.script = homeBurger(h.script || ''); store.write('pages', pages); }
  },
  'legal-v1': () => {
    const L = require('../scripts/legal'), pages = store.read('pages', []);
    const pp = pages.find(p => p.path === '/polityka-prywatnosci/'); if (pp) Object.assign(pp, L.privacy);
    if (!pages.find(p => p.path === '/regulamin/')) pages.push({ ...L.terms });
    store.write('pages', pages);
  },
  'rent-cal-v1': () => {
    const pages = store.read('pages', []), p = pages.find(x => x.path === '/wypozyczalnia/');
    if (p) { rentPage(p); store.write('pages', pages); }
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

module.exports = { homeWant, homeGoogle, homeLinks, run, heroFull, bodyTypes, typesGrid, typesTile, rentPage, wizardTypes, homeBurger };
