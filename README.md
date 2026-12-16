# JOKER CARS USA — strona w Node.js

Express + EJS, dane w plikach JSON w folderze `data/` (jak w r-web). Panel do zarządzania stroną: `/admin/`, panel klienta: `/panel-klienta/`.

## Start

```bash
npm install
cp .env.example .env   # ustaw ADMIN_PASSWORD, ADMIN_SECRET (i SMTP)
npm run dev            # http://localhost:3000, panel: http://localhost:3000/admin/
npm start              # produkcja
```

Przy pierwszym starcie brakujące pliki `data/*.json` tworzą się z treści startowych w `seed/`.

## Panel admina `/admin/`

Logowanie hasłem z `.env` (`ADMIN_PASSWORD`). Bez hasła panel jest wyłączony.

| Zakładka | Co robisz |
|---|---|
| Ogłoszenia | lista aut jak w WordPressie: Wszystkie / Opublikowane / Szkice / Kosz, filtry (stan, kategoria, typ, marka, model), szukaj po tytule, VIN i kliencie, działania masowe, gwiazdka „wyróżnione”. Edytor: dane auta, opis, wyposażenie, galeria (wgrywanie, kolejność przeciąganiem, okładka), cena, etap transportu |
| Ogłoszenie „Auta klientów” | dodatkowo sekcja **Panel klienta**: klient, VIN, data zakupu, port, kontener, przewoźnik, tracking, upoważnienie do odprawy, TAK/NIE (tłumaczenie, akcyza), status dokumentów (7 kroków), zdjęcia z portu, dokumenty, zdjęcia do rzeczoznawcy (ZIP). Zmiana etapu transportu lub dokumentów = e-mail do klienta |
| Słowniki | stany, kategorie, typy nadwozia, marki, modele (z marką), napędy, skrzynie, paliwa, cylindry, kolory, drzwi, wyposażenie |
| Klienci | konta panelu klienta: dodanie (e-mail z kodem jednorazowym), nowy kod, edycja, usunięcie |
| Zapytania | wszystkie formularze ze strony (wycena, kontakt, rezerwacje, zapytania o auta): status, notatka, eksport CSV |
| Strony i treści | **edycja na stronie** (`?edytuj=1`): klikasz w tekst lub zdjęcie i zmieniasz, zapis żółtym paskiem; tytuły i opisy dla Google; historia 20 wersji każdej strony |
| Ustawienia | telefon, e-mail, WhatsApp, adres, godziny, social media, tekst stopki – zmiana od razu w nagłówku, stopce i mailach |

Wspólne elementy są w jednym miejscu: menu `views/partials/header.ejs` (lista w `lib/site.js`), stopka `views/partials/footer.ejs`, pasek CTA `views/partials/cta.ejs`.

## Panel klienta `/panel-klienta/`

- Joker dodaje klienta → klient dostaje e-mail z kodem jednorazowym (ważny 30 dni).
- Pierwsze logowanie kodem → klient ustawia własne hasło (min. 8 znaków), które **nie wygasa**.
- „Nie pamiętam hasła” → nowy kod na e-mail (ważny 48 h).
- Klient widzi tylko swoje auta. Zdjęcia z portu, dokumenty i zdjęcia do rzeczoznawcy leżą poza `public/` (`data/private/`) i są wydawane tylko zalogowanemu właścicielowi lub adminowi (RODO).
- Po wgraniu 20. zdjęcia do rzeczoznawcy biuro dostaje e-mail.

## Adresy (1:1 z obecną stroną)

`/`, `/o-nas/`, `/import-z-usa/` (+ `proces-importu/`, `koszt-importu/`, `rodzaje-tytulow/`), `/faq/`, `/wypozyczalnia/`, `/kontakt/`, `/samochody-na-sprzedaz/`, `/listing/<adres-auta>/`, `/polityka-prywatnosci/`, `/sitemap.xml`, `/robots.txt`, `/health`.

## Struktura

```
server.js           serwer: strony, oferta, karta auta, formularz, sitemap
lib/site.js         menu, ustawienia, statusy, pomocnicze
lib/store.js        odczyt/zapis plików data/*.json, kopie w data/backups/
lib/admin.js        API panelu admina, wgrywanie zdjęć, ZIP
lib/panel.js        panel klienta
lib/auth.js         hasła (scrypt), sesje w podpisanym ciasteczku, limit prób
lib/mail.js         e-maile przez SMTP
lib/files.js        wgrywanie zdjęć (publiczne / prywatne)
admin/              interfejs panelu admina
views/              szablony EJS (partials/ = menu, stopka, nagłówek strony)
public/             CSS, JS, obrazki, wgrane zdjęcia (public/uploads/)
seed/               treści startowe (kopiowane do data/ przy pierwszym starcie)
```

## Import ogłoszeń z WordPressa

W `seed/listings.json` są już wszystkie 111 ogłoszeń z eksportu WP z 16.12.2026 (103 opublikowane, adresy `/listing/…/` 1:1).
Zdjęcia na razie ładują się z obecnej strony (`jokercarsusa.pl/wp-content/uploads/…`). **Przed wyłączeniem WordPressa** pobierz je na serwer:

```bash
node scripts/import-wp.js eksport.xml --download   # pobiera zdjęcia do public/uploads/wp/ i podmienia linki w data/listings.json
```

Nowy eksport (WP → Narzędzia → Eksport → Ogłoszenia) można wgrywać ponownie: dane panelu klienta i ogłoszenia dodane w nowym panelu zostają.

## Wdrożenie (cyber_Folks, jak r-web)

1. W DirectAdmin → Node.js: utwórz aplikację (Node 18+), plik startowy `server.js`.
2. Wgraj pliki (bez `node_modules`, `data/`, `.env`), uruchom `npm install --omit=dev`.
3. Utwórz `.env` z `.env.example`: `NODE_ENV=production`, `SITE_URL=https://jokercarsusa.pl`, mocne `ADMIN_PASSWORD`, losowe `ADMIN_SECRET`, SMTP (`s8.cyber-folks.pl`, port 465).
4. Panel działa tylko przez HTTPS (ciasteczko Secure w trybie produkcyjnym).

**Kopia zapasowa:** folder `data/` (treści, auta, klienci, zapytania, prywatne zdjęcia) i `public/uploads/`. Przy wgrywaniu nowej wersji kodu **nie nadpisuj** tych folderów.

### Automatyczne wdrożenie (GitHub Actions)

`.github/workflows/deploy.yml` po każdym pushu do `main` wgrywa kod przez rsync/SSH, robi `npm install --omit=dev` w środowisku nodevenv i restartuje aplikację. Pomija `.env`, `data/`, `public/uploads/`, `node_modules`.
Wymaga sekretów `SSH_HOST`, `SSH_PORT`, `SSH_USER`, `SSH_KEY`, `APP_DIR` oraz zmiennych `DEPLOY_ENABLED=true` i `SITE_URL` (Settings → Secrets and variables → Actions). Ręcznie: Actions → Deploy → Run workflow.
