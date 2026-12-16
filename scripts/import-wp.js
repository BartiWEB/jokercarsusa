#!/usr/bin/env node
// Import ogłoszeń z WordPressa (WP CarDealer) z pliku eksportu XML: Narzędzia → Eksport → Ogłoszenia.
//
//   node scripts/import-wp.js eksport.xml                 → zapisuje data/listings.json (zdjęcia z linkami do jokercarsusa.pl)
//   node scripts/import-wp.js eksport.xml --download      → dodatkowo pobiera zdjęcia do public/uploads/wp/ i podmienia linki
//   node scripts/import-wp.js eksport.xml --seed          → zapisuje do seed/listings.json (treści startowe w repo)
//
// Istniejące dane panelu klienta (klient, VIN, kontener, zdjęcia prywatne…) dla tego samego adresu auta zostają zachowane.
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const args = process.argv.slice(2);
const file = args.find(a => !a.startsWith('--'));
if (!file) { console.error('Podaj plik eksportu XML.'); process.exit(1); }
const DOWNLOAD = args.includes('--download'), SEED = args.includes('--seed');
const OUT = path.join(ROOT, SEED ? 'seed' : 'data', 'listings.json');
const TAX = path.join(ROOT, SEED ? 'seed' : 'data', 'taxonomies.json');

const xml = fs.readFileSync(file, 'utf8');
const cdata = s => s == null ? '' : s.replace(/^<!\[CDATA\[([\s\S]*)\]\]>$/, '$1');
const tag = (it, t) => { const m = it.match(new RegExp(`<${t}>([\\s\\S]*?)</${t}>`)); return m ? cdata(m[1].trim()) : ''; };
const meta = (it, k) => { const m = it.match(new RegExp(`<wp:meta_key><!\\[CDATA\\[${k}\\]\\]></wp:meta_key>\\s*<wp:meta_value><!\\[CDATA\\[([\\s\\S]*?)\\]\\]></wp:meta_value>`)); return m ? m[1] : ''; };
const cats = it => { const o = {}; for (const m of it.matchAll(/<category domain="([^"]+)"[^>]*><!\[CDATA\[([\s\S]*?)\]\]><\/category>/g)) (o[m[1]] = o[m[1]] || []).push(m[2].replace(/&amp;/g, '&')); return o; };
const decode = s => s.replace(/&amp;/g, '&').replace(/&#0?38;/g, '&').replace(/&quot;/g, '"').replace(/&#039;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ');

// opis: z HTML-a skopiowanego z Facebooka robi czyste akapity; emotki z obrazków zamienia na znaki
function cleanHtml(h) {
  let s = String(h || '');
  s = s.replace(/<img[^>]*alt="([^"]*)"[^>]*>/gi, '$1').replace(/<img[^>]*>/gi, '');
  s = s.replace(/<(script|style)[\s\S]*?<\/\1>/gi, '');
  s = s.replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|li|h[1-6])>/gi, '\n').replace(/<li[^>]*>/gi, '• ');
  s = s.replace(/<(strong|b)\b[^>]*>/gi, '\u0001').replace(/<\/(strong|b)>/gi, '\u0002');
  s = s.replace(/<[^>]+>/g, '');
  s = decode(s).replace(/\r/g, '');
  const lines = s.split('\n').map(l => l.replace(/[ \t\u00a0]+/g, ' ').trim()).filter(Boolean);
  const esc = t => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return lines.map(l => '<p>' + esc(l).replace(/\u0001/g, '<b>').replace(/\u0002/g, '</b>') + '</p>').join('')
    .replace(/<b>\s*<\/b>/g, '').replace(/[\u0001\u0002]/g, '');
}

// tablica PHP (serialize) z linkami galerii
const galleryOf = s => [...String(s || '').matchAll(/s:\d+:"(https?:\/\/[^"]+)"/g)].map(m => m[1]);

const MAP = {
  door: v => (v.match(/\d/) || [''])[0],
  fuel: v => ({ Hybrid: 'Hybryda' }[v] || v),
  type: v => v === 'PICKUP' ? 'Pickup' : v
};

const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map(m => m[1]).filter(it => /<wp:post_type><!\[CDATA\[listing\]\]>/.test(it));
const old = (() => { try { return JSON.parse(fs.readFileSync(OUT, 'utf8')); } catch (e) { return []; } })();
const oldBySlug = new Map(old.map(l => [l.slug, l]));

const out = items.map(it => {
  const c = cats(it), first = k => (c[k] || [''])[0];
  const status = { publish: 'publish', draft: 'draft', trash: 'trash', pending: 'draft', private: 'draft' }[tag(it, 'wp:status')] || 'draft';
  let slug = tag(it, 'wp:post_name') || meta(it, '_wp_desired_post_slug') || tag(it, 'wp:post_id');
  slug = slug.replace(/__trashed(-\d+)?$/, '');
  const cond = /klient/i.test(first('listing_condition')) ? 'klienci' : 'sprzedaz';
  const price = meta(it, '_listing_price').replace(/[^\d]/g, '');
  const eng = meta(it, '_listing_engine_size').replace(',', '.');
  const l = {
    id: +tag(it, 'wp:post_id'), wpId: +tag(it, 'wp:post_id'), slug, title: decode(tag(it, 'title')).trim(), status, condition: cond,
    category: MAP.type(first('listing_category')), type: MAP.type(first('listing_type')), make: first('listing_make'), model: first('listing_model'),
    price, featured: meta(it, '_listing_featured') === '1' || meta(it, '_listing_featured') === 'on' || /hot/i.test(first('listing_offer_type')),
    posted: tag(it, 'wp:post_date').slice(0, 10), year: meta(it, '_listing_year'), miles: +meta(it, '_listing_mileage').replace(/[^\d]/g, '') || '',
    engine: eng ? (/^\d+(\.\d+)?$/.test(eng) ? eng + ' l' : eng) : '', power: '', cylinders: first('listing_cylinder'), fuel: MAP.fuel(first('listing_fuel_type')),
    gearbox: first('listing_transmission'), drive: first('listing_drive_type'), color: first('listing_color'), doors: MAP.door(first('listing_door')),
    equipment: [], description: cleanHtml(tag(it, 'content:encoded')), gallery: galleryOf(meta(it, '_listing_gallery')), transport: 0, extra: [], panel: null
  };
  if (cond === 'klienci') l.panel = { client: '', vin: meta(it, '_listing_vin').toUpperCase(), buy: '', container: '', carrier: '', tracking: '', port: '', auth: '', tr: false, ex: false, doc: 0, port_ph: [], appr: [], docs_f: [] };
  const prev = oldBySlug.get(slug);
  if (prev) { // zachowaj to, co Joker już uzupełnił w nowym panelu
    if (!SEED && prev.panel && l.panel) l.panel = { ...l.panel, ...prev.panel, vin: prev.panel.vin || l.panel.vin };
    if (!SEED) l.transport = prev.transport || 0; // w seed/ statusy z podglądu były przykładowe
    if (prev.equipment && prev.equipment.length) l.equipment = prev.equipment;
    if (prev.power) l.power = prev.power;
  }
  return l;
});

// unikalne adresy i tytuły
const seen = new Set();
out.forEach(l => { if (!l.title) l.title = 'Bez tytułu'; let s = l.slug, i = 2; while (seen.has(s)) s = `${l.slug}-${i++}`; l.slug = s; seen.add(s); });

// ogłoszenia dodane już w nowym panelu (bez odpowiednika w WP) zostają
const wpSlugs = new Set(out.map(l => l.slug));
const keep = old.filter(l => !l.wpId && !wpSlugs.has(l.slug) && !(SEED));
let nextId = Math.max(0, ...out.map(l => l.id)) + 1;
keep.forEach(l => { if (out.some(x => x.id === l.id)) l.id = nextId++; });
const all = [...out, ...keep];

async function download() {
  const dir = path.join(ROOT, 'public', 'uploads', 'wp');
  const urls = [...new Set(all.flatMap(l => l.gallery).filter(u => /^https?:\/\/(www\.)?jokercarsusa\.pl\/wp-content\/uploads\//.test(u)))];
  console.log(`Pobieram ${urls.length} zdjęć…`);
  const map = new Map(); let done = 0, fail = 0;
  const work = async () => {
    while (urls.length) {
      const u = urls.shift(), rel = u.replace(/^https?:\/\/(www\.)?jokercarsusa\.pl\/wp-content\/uploads\//, ''), dest = path.join(dir, rel);
      try {
        if (!fs.existsSync(dest)) {
          const r = await fetch(u); if (!r.ok) throw new Error(r.status);
          fs.mkdirSync(path.dirname(dest), { recursive: true }); fs.writeFileSync(dest, Buffer.from(await r.arrayBuffer()));
        }
        map.set(u, '/uploads/wp/' + rel); done++;
      } catch (e) { fail++; console.warn('  nie pobrano', u, e.message); }
      if ((done + fail) % 50 === 0) console.log(`  ${done + fail}…`);
    }
  };
  await Promise.all([1, 2, 3, 4].map(work));
  all.forEach(l => { l.gallery = l.gallery.map(u => map.get(u) || u); });
  console.log(`Zdjęcia: pobrane ${done}, błędy ${fail}.`);
}

(async () => {
  if (DOWNLOAD) await download();
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify(all, null, 1));
  // słowniki: dopisz wartości użyte w ogłoszeniach
  let T = {}; try { T = JSON.parse(fs.readFileSync(TAX, 'utf8')); } catch (e) { T = JSON.parse(fs.readFileSync(path.join(ROOT, 'seed', 'taxonomies.json'), 'utf8')); }
  const add = (k, v) => { if (!v) return; T[k] = T[k] || []; if (!T[k].includes(v)) T[k].push(v); };
  all.forEach(l => { add('category', l.category); add('type', l.type); add('make', l.make); if (l.make && l.model) add('model', `${l.make}|${l.model}`); add('drive', l.drive); add('gearbox', l.gearbox); add('fuel', l.fuel); add('cylinders', l.cylinders); add('color', l.color); add('doors', l.doors); });
  ['make', 'model'].forEach(k => T[k].sort((a, b) => a.localeCompare(b, 'pl')));
  fs.writeFileSync(TAX, JSON.stringify(T, null, 1));
  const n = s => all.filter(l => l.status === s).length;
  console.log(`Zapisano ${all.length} ogłoszeń do ${path.relative(ROOT, OUT)}: opublikowane ${n('publish')}, szkice ${n('draft')}, kosz ${n('trash')}; na sprzedaż ${all.filter(l => l.condition === 'sprzedaz').length}, auta klientów ${all.filter(l => l.condition === 'klienci').length}.`);
  console.log('Uruchom ponownie aplikację, aby wczytała nowe dane.');
})();
