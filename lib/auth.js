// Logowanie: hasła scrypt, sesja w podpisanym ciasteczku (HMAC), limit prób.
const crypto = require('crypto');

const SECRET = process.env.ADMIN_SECRET || crypto.randomBytes(32).toString('hex');
if (!process.env.ADMIN_SECRET) console.warn('[auth] Brak ADMIN_SECRET w .env – sesje wygasną po restarcie.');
const PROD = process.env.NODE_ENV === 'production';

function hash(pw) {
  const salt = crypto.randomBytes(16).toString('hex');
  return 'scrypt$' + salt + '$' + crypto.scryptSync(String(pw), salt, 64).toString('hex');
}
function verify(pw, stored) {
  if (!stored || !stored.startsWith('scrypt$')) return false;
  const [, salt, h] = stored.split('$');
  const a = crypto.scryptSync(String(pw), salt, 64), b = Buffer.from(h, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

const sign = v => crypto.createHmac('sha256', SECRET).update(v).digest('base64url');

function parseCookies(req) {
  const out = {};
  (req.headers.cookie || '').split(';').forEach(p => {
    const i = p.indexOf('=');
    if (i > 0) out[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim());
  });
  return out;
}

// name: 'jc_admin' | 'jc_client'; data: {id, ...}; days: ważność
function setSession(res, name, data, days) {
  const body = Buffer.from(JSON.stringify({ ...data, exp: Date.now() + days * 864e5 })).toString('base64url');
  res.cookie(name, body + '.' + sign(body), {
    httpOnly: true, sameSite: 'lax', secure: PROD, maxAge: days * 864e5, path: '/'
  });
}
function getSession(req, name) {
  const v = parseCookies(req)[name];
  if (!v) return null;
  const [body, sig] = v.split('.');
  if (!body || !sig) return null;
  const good = sign(body);
  if (good.length !== sig.length || !crypto.timingSafeEqual(Buffer.from(good), Buffer.from(sig))) return null;
  try {
    const d = JSON.parse(Buffer.from(body, 'base64url').toString());
    return d.exp > Date.now() ? d : null;
  } catch (e) { return null; }
}
function clearSession(res, name) { res.clearCookie(name, { path: '/' }); }

// limit prób logowania: 8 nieudanych / 15 min na IP
const tries = new Map();
function tooMany(ip) {
  const t = tries.get(ip);
  return t && t.n >= 8 && Date.now() - t.at < 15 * 60e3;
}
function failed(ip) {
  const t = tries.get(ip);
  if (!t || Date.now() - t.at > 15 * 60e3) tries.set(ip, { n: 1, at: Date.now() });
  else t.n++;
}
function ok(ip) { tries.delete(ip); }

// ochrona formularzy POST: żądanie musi pochodzić z tej samej domeny
function sameOrigin(req, res, next) {
  if (req.method !== 'POST') return next();
  const o = req.headers.origin || req.headers.referer || '';
  if (!o) return next();
  try {
    if (new URL(o).host === req.headers.host) return next();
  } catch (e) { /* zły nagłówek */ }
  res.status(403).send('Niedozwolone żądanie.');
}

const otp = () => 'JC-' + crypto.randomInt(100000, 999999);

module.exports = { hash, verify, setSession, getSession, clearSession, tooMany, failed, ok, sameOrigin, otp };
