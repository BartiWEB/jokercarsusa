// Ocena i opinie Google (Places API New). Klucz: GOOGLE_PLACES_KEY, miejsce: GOOGLE_PLACE_ID
// (bez ID szuka firmy po nazwie i adresie – GOOGLE_PLACE_QUERY). Wynik w data/google.json, odświeżany co 12 h.
const store = require('./store');

const KEY = () => process.env.GOOGLE_PLACES_KEY || process.env.GOOGLE_API_KEY || '';
const QUERY = () => process.env.GOOGLE_PLACE_QUERY || 'JOKER CARS USA Podkarpacka 37b Rzeszów';
const TTL = 12 * 3600e3;
let busy = null;

async function call(url, opt, mask) {
  const r = await fetch(url, { ...opt, headers: { 'X-Goog-Api-Key': KEY(), 'X-Goog-FieldMask': mask, 'Content-Type': 'application/json', ...(opt.headers || {}) } });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error((j.error && j.error.message) || 'HTTP ' + r.status);
  return j;
}

async function placeId() {
  if (process.env.GOOGLE_PLACE_ID) return process.env.GOOGLE_PLACE_ID;
  const g = store.read('google', {});
  if (g.placeId && g.query === QUERY()) return g.placeId;
  const j = await call('https://places.googleapis.com/v1/places:searchText', { method: 'POST', body: JSON.stringify({ textQuery: QUERY(), languageCode: 'pl' }) }, 'places.id,places.displayName,places.formattedAddress');
  const p = (j.places || [])[0];
  if (!p) throw new Error('Nie znaleziono firmy w Google dla: ' + QUERY());
  store.write('google', { ...g, placeId: p.id, query: QUERY(), name: p.displayName && p.displayName.text, address: p.formattedAddress });
  return p.id;
}

async function refresh() {
  if (!KEY()) return null;
  if (busy) return busy;
  busy = (async () => {
    const g = store.read('google', {});
    try {
      const id = await placeId();
      const j = await call(`https://places.googleapis.com/v1/places/${encodeURIComponent(id)}?languageCode=pl`, { method: 'GET' }, 'id,displayName,rating,userRatingCount,googleMapsUri,reviews');
      const reviews = (j.reviews || []).map(v => ({
        author: (v.authorAttribution && v.authorAttribution.displayName) || 'Klient Google',
        photo: (v.authorAttribution && v.authorAttribution.photoUri) || '',
        link: (v.authorAttribution && v.authorAttribution.uri) || '',
        rating: v.rating || 5,
        text: ((v.originalText || v.text || {}).text || '').trim(),
        when: v.relativePublishTimeDescription || '', time: v.publishTime || ''
      })).filter(v => v.text);
      // poprzednio pobrane opinie zostają (API daje max 5), nowe na początku, bez duplikatów
      const old = (g.reviews || []).filter(o => !reviews.some(n => n.author === o.author && n.text === o.text));
      const next = { ...store.read('google', {}), rating: j.rating, count: j.userRatingCount, url: j.googleMapsUri,
        reviews: [...reviews, ...old].filter(v => v.rating >= 4).slice(0, 12), at: Date.now(), error: '' };
      store.write('google', next);
      return next;
    } catch (e) {
      console.error('[google]', e.message);
      store.write('google', { ...store.read('google', {}), error: e.message, at: Date.now() });
      return null;
    } finally { busy = null; }
  })();
  return busy;
}

// dane publiczne (bez zapytań do Google przy każdym wejściu)
function get() {
  const g = store.read('google', {});
  if (KEY() && (!g.at || Date.now() - g.at > TTL)) refresh();
  if (!g.rating) return null;
  return { rating: g.rating, count: g.count, url: g.url, reviews: (g.reviews || []).map(({ author, photo, rating, text, when }) => ({ author, photo, rating, text, when })) };
}
const status = () => { const g = store.read('google', {}); return { key: !!KEY(), placeId: g.placeId || process.env.GOOGLE_PLACE_ID || '', name: g.name || '', rating: g.rating || null, count: g.count || 0, reviews: (g.reviews || []).length, at: g.at || 0, error: g.error || '' }; };

module.exports = { get, refresh, status };
