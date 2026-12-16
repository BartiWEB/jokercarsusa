// Wspólne dane strony: ustawienia, menu, ogłoszenia, słowniki.
const store = require('./store');

const STATUS = ['', 'W drodze do portu', 'W porcie w USA', 'W kontenerze – płynie do Polski', 'W porcie w Europie', 'Odebrane przez klienta'];
const DOCS = ['W trakcie kompletowania', 'W biurze Joker Cars', 'W trakcie przygotowań do rejestracji', 'Gotowe', 'Nadane', 'Wysłane', 'Odebrane przez klienta'];
const statusColor = k => k <= 2 ? '#F72723' : k <= 4 ? '#FFC233' : '#3DDC84';

// MENU – jedno miejsce dla nagłówka strony głównej, podstron i menu mobilnego
const NAV = [
  { href: '/o-nas/', label: 'O NAS', m: 'O nas' },
  { href: '/import-z-usa/', label: 'IMPORT Z USA', m: 'Import z USA', sub: [
    { href: '/import-z-usa/proces-importu/', label: 'Proces importu' },
    { href: '/import-z-usa/koszt-importu/', label: 'Koszt importu' },
    { href: '/import-z-usa/rodzaje-tytulow/', label: 'Rodzaje tytułów' }] },
  { href: '/samochody-na-sprzedaz/', label: 'OFERTA', m: 'Oferta' },
  { href: '/faq/', label: 'FAQ', m: 'FAQ' },
  { href: '/wypozyczalnia/', label: 'WYPOŻYCZALNIA', m: 'Wypożyczalnia' },
  { href: '/kontakt/', label: 'KONTAKT', m: 'Kontakt' }
];

function settings() {
  const s = { ...store.read('settings', {}) };
  s.phoneHref = 'tel:' + String(s.phone || '').replace(/[^\d+]/g, '');
  s.waHref = 'https://wa.me/' + String(s.whatsapp || '').replace(/\D/g, '');
  return s;
}

const listings = () => store.read('listings', []);
const published = () => listings().filter(l => l.status === 'publish');
const bySlug = slug => listings().find(l => l.slug === slug);
const taxonomies = () => store.read('taxonomies', {});
const pages = () => store.read('pages', []);
const pageByPath = p => pages().find(x => x.path === p);

const fmtNum = n => (n === '' || n == null || isNaN(+n)) ? '' : Number(n).toLocaleString('pl-PL');
const fmtPrice = p => p === '' || p == null ? '' : (isNaN(+p) ? String(p) : fmtNum(p) + ' zł');
const cover = l => (l.gallery && l.gallery[0]) || '';
const sortNewest = (a, b) => String(b.posted).localeCompare(String(a.posted)) || b.id - a.id;

function slugify(s) {
  return String(s || '').toLowerCase()
    .replace(/[ąćęłńóśźż]/g, c => ({ ą: 'a', ć: 'c', ę: 'e', ł: 'l', ń: 'n', ó: 'o', ś: 's', ź: 'z', ż: 'z' }[c]))
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80) || 'auto';
}

module.exports = { STATUS, DOCS, statusColor, NAV, settings, listings, published, bySlug, taxonomies, pages, pageByPath, fmtNum, fmtPrice, cover, sortNewest, slugify };
