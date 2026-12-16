// Prosty magazyn danych w plikach JSON (jak w r-web): data/<nazwa>.json
// Zapis atomowy (plik tymczasowy + rename), kopia poprzedniej wersji w data/backups/.
const fs = require('fs');
const path = require('path');

const DIR = path.join(__dirname, '..', 'data');
const BAK = path.join(DIR, 'backups');
const cache = {};

function file(name) { return path.join(DIR, name + '.json'); }

function read(name, fallback) {
  if (cache[name] !== undefined) return cache[name];
  try {
    cache[name] = JSON.parse(fs.readFileSync(file(name), 'utf8'));
  } catch (e) {
    if (e.code !== 'ENOENT') console.error('[store] błąd odczytu', name, e.message);
    cache[name] = fallback === undefined ? null : fallback;
  }
  return cache[name];
}

function write(name, data) {
  fs.mkdirSync(BAK, { recursive: true });
  const f = file(name);
  if (fs.existsSync(f)) {
    // jedna kopia na godzinę na plik – łatwe przywrócenie po pomyłce
    const stamp = new Date().toISOString().slice(0, 13).replace(/[-T:]/g, '');
    const b = path.join(BAK, `${name}-${stamp}.json`);
    if (!fs.existsSync(b)) fs.copyFileSync(f, b);
  }
  const tmp = f + '.' + process.pid + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(data, null, 1));
  fs.renameSync(tmp, f);
  cache[name] = data;
  return data;
}

// czyści stare kopie (> 30 dni)
function pruneBackups() {
  try {
    const lim = Date.now() - 30 * 864e5;
    for (const f of fs.readdirSync(BAK)) {
      const p = path.join(BAK, f);
      if (fs.statSync(p).mtimeMs < lim) fs.unlinkSync(p);
    }
  } catch (e) { /* brak folderu */ }
}

// pierwszy start: brakujące pliki danych kopiowane z seed/ (treści startowe z repo)
function init() {
  const SEED = path.join(__dirname, '..', 'seed');
  fs.mkdirSync(DIR, { recursive: true });
  for (const f of fs.readdirSync(SEED)) {
    const t = path.join(DIR, f);
    if (f.endsWith('.json') && !fs.existsSync(t)) { fs.copyFileSync(path.join(SEED, f), t); console.log('[store] utworzono data/' + f + ' z seed/'); }
  }
}
init();

const nextId = list => list.reduce((m, x) => Math.max(m, +x.id || 0), 0) + 1;

module.exports = { read, write, nextId, pruneBackups, DIR };
