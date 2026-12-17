// Licznik wyświetleń ogłoszeń: data/views.json { slug: liczba }. Start od liczników ze starego WP (seed/wp-views.json).
// Bez botów i bez admina; ten sam odwiedzający (IP) liczony raz na 6 h dla danego auta. Zapis na dysk co 30 s.
const fs = require('fs');
const path = require('path');
const store = require('./store');

let V = store.read('views', null);
if (!V) {
  try { V = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'seed', 'wp-views.json'), 'utf8')); } catch (e) { V = {}; }
  store.write('views', V);
}
let dirty = false;
const seen = new Map();
const BOT = /bot|crawl|spider|slurp|facebookexternalhit|preview|monitor|curl|wget|python|headless|lighthouse|pingdom|uptime/i;

function hit(req, slug) {
  if (BOT.test(req.get('user-agent') || '') || req.method !== 'GET') return V[slug] || 0;
  const k = req.ip + '|' + slug, now = Date.now(), t = seen.get(k);
  if (t && now - t < 6 * 3600e3) return V[slug] || 0;
  seen.set(k, now); V[slug] = (V[slug] || 0) + 1; dirty = true;
  return V[slug];
}
const get = slug => V[slug] || 0;
const all = () => V;

setInterval(() => { if (dirty) { dirty = false; store.write('views', V); } }, 30e3).unref();
setInterval(() => { const now = Date.now(); for (const [k, t] of seen) if (now - t > 6 * 3600e3) seen.delete(k); }, 3600e3).unref();
process.on('SIGTERM', () => { if (dirty) store.write('views', V); process.exit(0); });

module.exports = { hit, get, all };
