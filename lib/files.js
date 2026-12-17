// Wgrywanie zdjęć: publiczne (galeria ogłoszeń) → public/uploads/RRRR/MM/,
// prywatne (zdjęcia z portu, zdjęcia do rzeczoznawcy) → data/private/<id ogłoszenia>/<rodzaj>/ – tylko po zalogowaniu.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const { slugify } = require('./site');

const ROOT = path.join(__dirname, '..');
const PUB = path.join(ROOT, 'public', 'uploads');
const PRIV = path.join(ROOT, 'data', 'private');
const OK = /^image\/(jpeg|png|webp|gif|heic|heif)$/;
const EXT = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/gif': '.gif', 'image/heic': '.heic', 'image/heif': '.heif' };

const DOC = /^(application\/(pdf|msword|vnd\.openxmlformats-officedocument\.(wordprocessingml\.document|spreadsheetml\.sheet)|vnd\.ms-excel|vnd\.oasis\.opendocument\.(text|spreadsheet))|text\/plain)$/;
const DOC_EXT = /^\.(pdf|docx?|xlsx?|odt|ods|txt)$/i;
const fname = file => !EXT[file.mimetype] && DOC_EXT.test(path.extname(file.originalname)) ? slugify(path.parse(file.originalname).name).slice(0, 40) + '-' + crypto.randomBytes(4).toString('hex') + path.extname(file.originalname).toLowerCase() : slugify(path.parse(file.originalname).name).slice(0, 40) + '-' + crypto.randomBytes(4).toString('hex') + (EXT[file.mimetype] || '.jpg');

function uploader(dirFn, max = 40, docs = false) {
  const up = multer({
    storage: multer.diskStorage({
      destination: (req, file, cb) => { const d = dirFn(req); fs.mkdirSync(d, { recursive: true }); cb(null, d); },
      filename: (req, file, cb) => cb(null, fname(file))
    }),
    limits: { fileSize: 15 * 1024 * 1024, files: max },
    fileFilter: (req, file, cb) => cb(null, file.fieldname === 'thumbs' ? file.mimetype === 'image/jpeg' : OK.test(file.mimetype) || (docs && (DOC.test(file.mimetype) || DOC_EXT.test(path.extname(file.originalname)))))
  }).fields([{ name: 'files', maxCount: max }, { name: 'thumbs', maxCount: max }]);
  // miniatury z przeglądarki: thumbs[n] → <oryginał>.t.jpg obok oryginału
  return (req, res, next) => up(req, res, err => {
    const F = (req.files && req.files.files) || [], T = (req.files && req.files.thumbs) || [];
    req.files = F;
    for (const t of T) {
      const o = F[+t.originalname];
      if (o && !err && t.size < 600 * 1024) fs.rename(t.path, o.path + '.t.jpg', () => {}); else fs.rm(t.path, { force: true }, () => {});
    }
    next(err);
  });
}

const pubDir = () => { const d = new Date(); return path.join(PUB, String(d.getFullYear()), String(d.getMonth() + 1).padStart(2, '0')); };
const pubUrl = abs => '/' + path.relative(path.join(ROOT, 'public'), abs).split(path.sep).join('/');
const KINDS = ['port', 'appr', 'docs'];
const privDir = (id, kind) => path.join(PRIV, String(+id), KINDS.includes(kind) ? kind : 'appr');
const privPath = (id, kind, name) => path.join(privDir(id, kind), path.basename(String(name)));

// auta w panelu klientów (osobno od ogłoszeń): data/private/auta/<id>/<rodzaj>/
const CAR_KINDS = ['auction', 'port', 'appr', 'docs'];
const carDir = (id, kind) => path.join(PRIV, 'auta', String(+id), CAR_KINDS.includes(kind) ? kind : 'appr');
const carPath = (id, kind, name) => path.join(carDir(id, kind), path.basename(String(name)));
const carRm = (id, kind, name) => { const p = carPath(id, kind, name); fs.rm(p, { force: true }, () => {}); fs.rm(p + '.t.jpg', { force: true }, () => {}); };
const carRemove = id => fs.rm(path.join(PRIV, 'auta', String(+id)), { recursive: true, force: true }, () => {});

function removePublic(url) {
  if (!/^\/uploads\//.test(url)) return;
  const p = path.join(ROOT, 'public', url);
  if (p.startsWith(PUB)) fs.rm(p, { force: true }, () => {});
}

module.exports = { uploader, pubDir, pubUrl, privDir, privPath, removePublic, KINDS, CAR_KINDS, carDir, carPath, carRemove, carRm };
