// Terminarz wypożyczalni (laweta, bus 9-osobowy): terminy zajęte przez biuro w data/rent.json.
// Czas zapisujemy jako tekst „RRRR-MM-DDTGG:MM” (czas polski) – porównanie tekstowe = porównanie dat.
const store = require('./store');

const ITEMS = { laweta: 'Autolaweta', bus: 'Bus 9-osobowy' };
const HOURS = [7, 20]; // godziny odbioru/zwrotu: 07:00–20:00
const RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

const all = () => store.read('rent', []);
const nowPL = () => new Date().toLocaleString('sv-SE', { timeZone: 'Europe/Warsaw' }).slice(0, 16).replace(' ', 'T');
const overlaps = (item, from, to, skipId) => all().some(b => b.item === item && b.id !== skipId && from < b.to && to > b.from);
const itemOf = s => Object.keys(ITEMS).find(k => k === s || ITEMS[k] === s) || '';

function clean(b) {
  const item = itemOf(b.item), from = String(b.from || ''), to = String(b.to || '');
  if (!item) throw new Error('Wybierz laweta / bus.');
  if (!RE.test(from) || !RE.test(to)) throw new Error('Podaj datę i godzinę od–do.');
  if (to <= from) throw new Error('Koniec musi być po początku.');
  return { item, from, to, note: String(b.note || '').trim().slice(0, 300) };
}

// publicznie: tylko zajęte przedziały od dziś (bez notatek)
function publicBusy() {
  const today = nowPL().slice(0, 10) + 'T00:00', out = {};
  for (const k of Object.keys(ITEMS)) out[k] = all().filter(b => b.item === k && b.to > today).map(b => [b.from, b.to]);
  return { ok: true, items: ITEMS, hours: HOURS, now: nowPL(), busy: out };
}

function mount(router, json) {
  router.get('/api/rent', (req, res) => res.json({ ok: true, items: ITEMS, hours: HOURS, blocks: all().sort((a, b) => a.from.localeCompare(b.from)) }));
  router.post('/api/rent', json, (req, res) => {
    try {
      const b = clean(req.body || {}), list = all();
      const blk = { id: Date.now(), ...b, lead: +req.body.lead || undefined, at: new Date().toISOString() };
      list.push(blk); store.write('rent', list); res.json({ ok: true, block: blk, clash: overlaps(b.item, b.from, b.to, blk.id) });
    } catch (e) { res.status(400).json({ ok: false, error: e.message }); }
  });
  router.put('/api/rent/:id', json, (req, res) => {
    const list = all(), x = list.find(b => b.id === +req.params.id);
    if (!x) return res.status(404).json({ ok: false, error: 'Nie ma takiego terminu.' });
    try { Object.assign(x, clean(req.body || {})); store.write('rent', list); res.json({ ok: true, block: x }); } catch (e) { res.status(400).json({ ok: false, error: e.message }); }
  });
  router.delete('/api/rent/:id', (req, res) => { store.write('rent', all().filter(b => b.id !== +req.params.id)); res.json({ ok: true }); });
}

module.exports = { ITEMS, HOURS, RE, all, nowPL, overlaps, itemOf, publicBusy, mount };
