// Treści: Polityka prywatności i Regulamin serwisu (używa ich migracja 'legal-v1' i seed/pages.json).
// Dane rejestrowe oznaczone [do uzupełnienia] – Joker uzupełnia na stronie (?edytuj=1).
const hero = (crumb, eye, h1, lead) => `<section class="hero"><div class="bg"><img src="/assets/car1.jpg" alt=""></div>
<div class="w"><nav class="crumbs" aria-label="Okruszki"><a href="/">Strona główna</a><span>${crumb}</span></nav>
<div class="live" style="margin-top:26px"><i></i>${eye}</div><h1>${h1}</h1><p class="lead">${lead}</p></div></section>`;
const sec = items => `<section class="sec"><div class="w" style="max-width:860px;display:grid;gap:14px;color:var(--t);font-size:16.5px">
${items.map(([h, ...ps]) => `<h2 class="h2" style="font-size:26px;margin-top:14px">${h}</h2>${ps.map(p => Array.isArray(p) ? `<ul style="margin:0;padding-left:22px;display:grid;gap:6px">${p.map(li => `<li>${li}</li>`).join('')}</ul>` : `<p>${p}</p>`).join('')}`).join('\n')}
<p style="margin-top:20px;font-size:14px;color:var(--m)">Wersja obowiązuje od: [data publikacji – do uzupełnienia].</p>
</div></section>`;

const FIRMA = 'JOKER CARS USA [pełna nazwa firmy i imię i nazwisko właściciela – do uzupełnienia], ul. Podkarpacka 37b, 35-082 Rzeszów, NIP: [do uzupełnienia]';

const privacy = hero('Polityka prywatności', 'RODO', 'Polityka prywatności', 'Jak przetwarzamy dane osobowe klientów i osób, które kontaktują się z JOKER CARS USA przez stronę, panel klienta, telefon lub komunikatory.') + sec([
  ['1. Administrator danych', `Administratorem Twoich danych osobowych jest ${FIRMA} (dalej: „JOKER CARS USA”, „my”).`, 'Kontakt w sprawach danych osobowych: e-mail <a href="mailto:biuro@jokercarsusa.pl" style="color:inherit;text-decoration:underline">biuro@jokercarsusa.pl</a>, tel. +48 697 452 600 lub pisemnie na adres siedziby.'],
  ['2. Jakie dane zbieramy', 'Zbieramy tylko dane, które są potrzebne do obsługi Twojej sprawy:', [
    '<b>formularze na stronie</b> (wycena, kontakt, zapytanie o auto): imię, nazwisko, telefon, e-mail, preferowany sposób kontaktu, link do aukcji, treść wiadomości;',
    '<b>rezerwacja lawety lub busa</b>: rodzaj pojazdu, termin odbioru i zwrotu, imię i nazwisko, telefon;',
    '<b>panel klienta</b>: imię, nazwisko, e-mail, telefon, adres (ulica, kod pocztowy, miejscowość), dane kupionego auta (marka, model, VIN, rocznik, przebieg), dane transportu (numer kontenera, przewoźnik, port), dokumenty pojazdu, zdjęcia z aukcji i portu oraz zdjęcia wgrane przez Ciebie do wyceny rzeczoznawcy;',
    '<b>dane techniczne</b>: adres IP i informacje o przeglądarce zapisywane w logach serwera w celach bezpieczeństwa.']],
  ['3. Cele i podstawy prawne', [
    'odpowiedź na zapytanie, przygotowanie wyceny i kontakt przed zawarciem umowy – art. 6 ust. 1 lit. b RODO;',
    'realizacja umowy importu pojazdu lub najmu lawety/busa oraz prowadzenie panelu klienta – art. 6 ust. 1 lit. b RODO;',
    'wysyłanie e-maili z kodem dostępu i informacjami o zmianie statusu auta – art. 6 ust. 1 lit. b RODO;',
    'obowiązki księgowe i podatkowe – art. 6 ust. 1 lit. c RODO;',
    'bezpieczeństwo strony, ochrona przed nadużyciami oraz ustalenie i dochodzenie roszczeń – nasz prawnie uzasadniony interes, art. 6 ust. 1 lit. f RODO.'],
    'Podanie danych jest dobrowolne, ale bez nich nie odpowiemy na zapytanie ani nie poprowadzimy importu.'],
  ['4. Panel klienta', 'Konto w panelu klienta zakłada wyłącznie biuro JOKER CARS USA. Dane w panelu widzi tylko zalogowany klient i biuro. Hasło przechowujemy wyłącznie w postaci zaszyfrowanej (skrót) – nikt, także my, nie zna Twojego hasła. Pliki i zdjęcia z panelu nie są dostępne publicznie ani dla wyszukiwarek.'],
  ['5. Komu przekazujemy dane', 'Dane przekazujemy tylko wtedy, gdy jest to potrzebne do realizacji usługi:', [
    'firmom transportowym i spedycyjnym, agencjom celnym, tłumaczom przysięgłym i rzeczoznawcom – w zakresie potrzebnym do importu i rejestracji auta;',
    'dostawcy hostingu i poczty e-mail – cyber_Folks S.A. (serwery w Polsce);',
    'biuru rachunkowemu oraz organom publicznym, gdy wymagają tego przepisy.'],
    'Nie sprzedajemy danych i nie udostępniamy ich w celach reklamowych.'],
  ['6. Usługi zewnętrzne na stronie', [
    '<b>Google Fonts</b> (Google Ireland Ltd.) – czcionki strony są pobierane z serwerów Google, przez co Google otrzymuje Twój adres IP;',
    '<b>Mapy Google</b> – przycisk „Prowadź do nas” otwiera Mapy Google; dane przetwarza wtedy Google na własnych zasadach;',
    '<b>WhatsApp</b> (WhatsApp Ireland Ltd.) – jeśli napiszesz do nas przez WhatsApp, rozmowa odbywa się w tej aplikacji na zasadach jej regulaminu;',
    '<b>zdjęcia aut z aukcji</b> mogą być wyświetlane z serwerów domów aukcyjnych (np. Copart, IAAI).'],
    'Część tych firm może przekazywać dane poza Europejski Obszar Gospodarczy na podstawie standardowych klauzul umownych lub decyzji Komisji Europejskiej (EU-US Data Privacy Framework).'],
  ['7. Jak długo przechowujemy dane', [
    'zapytania z formularzy i rezerwacje, które nie zakończyły się umową – do 12 miesięcy od ostatniego kontaktu;',
    'dane klientów i panelu klienta – przez czas realizacji umowy, a następnie do upływu okresu przedawnienia roszczeń;',
    'dokumenty księgowe – przez okres wymagany przepisami podatkowymi (zwykle 5 lat od końca roku podatkowego);',
    'logi serwera – do 30 dni.']],
  ['8. Twoje prawa', 'Masz prawo do: dostępu do swoich danych, ich sprostowania, usunięcia, ograniczenia przetwarzania, przenoszenia danych oraz sprzeciwu wobec przetwarzania opartego na naszym prawnie uzasadnionym interesie. Aby skorzystać z praw, napisz na biuro@jokercarsusa.pl.', 'Masz też prawo wnieść skargę do Prezesa Urzędu Ochrony Danych Osobowych (ul. Stawki 2, 00-193 Warszawa, uodo.gov.pl).'],
  ['9. Ciasteczka i pamięć przeglądarki', 'Strona nie używa ciasteczek reklamowych ani analitycznych. Korzystamy wyłącznie z niezbędnych mechanizmów:', [
    'ciasteczko sesji panelu klienta (utrzymanie zalogowania) – usuwane po wylogowaniu lub wygaśnięciu sesji;',
    'pamięć przeglądarki (localStorage / sessionStorage) – zapamiętanie wybranego trybu dziennego lub nocnego i jednorazowego ekranu ładowania; dane te zostają na Twoim urządzeniu i nie są wysyłane do nas.'],
    'Możesz je w każdej chwili usunąć w ustawieniach przeglądarki.'],
  ['10. Bezpieczeństwo', 'Stosujemy szyfrowane połączenie (HTTPS), szyfrowanie haseł, ograniczenie liczby prób logowania i dostęp do danych tylko dla upoważnionych osób.'],
  ['11. Zmiany polityki', 'Polityka może się zmieniać, np. przy nowych funkcjach strony. Aktualna wersja jest zawsze dostępna na tej stronie.']
]);

const terms = hero('Regulamin', 'ZASADY KORZYSTANIA', 'Regulamin serwisu i panelu klienta', 'Zasady korzystania ze strony jokercarsusa.pl, formularzy, rezerwacji oraz panelu klienta JOKER CARS USA.') + sec([
  ['§ 1. Postanowienia ogólne', 'Regulamin określa zasady świadczenia usług drogą elektroniczną w serwisie jokercarsusa.pl (dalej: „Serwis”), zgodnie z ustawą z dnia 18 lipca 2002 r. o świadczeniu usług drogą elektroniczną.', `Usługodawcą jest ${FIRMA}, e-mail: biuro@jokercarsusa.pl, tel. +48 697 452 600 (dalej: „Usługodawca”).`],
  ['§ 2. Usługi w Serwisie', 'Usługodawca nieodpłatnie udostępnia:', [
    'przeglądanie informacji o usługach, ofert aut na sprzedaż oraz aut sprowadzonych dla klientów;',
    'formularze kontaktowe i formularz darmowej wyceny importu;',
    'formularz zapytania o rezerwację lawety lub busa 9-osobowego;',
    'panel klienta – konto, w którym klient śledzi status importu swojego auta, pobiera dokumenty i zdjęcia oraz wgrywa zdjęcia do wyceny rzeczoznawcy.']],
  ['§ 3. Wymagania techniczne', 'Do korzystania z Serwisu potrzebne jest urządzenie z dostępem do internetu, aktualna przeglądarka (np. Chrome, Firefox, Safari, Edge) z włączoną obsługą JavaScript i ciasteczek, a do panelu klienta – aktywny adres e-mail.'],
  ['§ 4. Formularze i rezerwacje', 'Wysłanie formularza wyceny, kontaktu lub rezerwacji jest wyłącznie zapytaniem i nie oznacza zawarcia umowy. Ceny i informacje na stronie nie stanowią oferty w rozumieniu Kodeksu cywilnego, chyba że wyraźnie zaznaczono inaczej.', 'Termin wybrany w kalendarzu rezerwacji jest wstępny. Rezerwację potwierdza biuro telefonicznie lub e-mailem. Umowa najmu lawety lub busa jest zawierana przy odbiorze pojazdu, na warunkach podanych na stronie Wypożyczalnia i w umowie najmu.', 'Umowa importu pojazdu jest zawierana odrębnie, w formie pisemnej lub dokumentowej, i to ona określa wynagrodzenie, terminy i obowiązki stron.'],
  ['§ 5. Panel klienta', [
    'Konto w panelu klienta zakłada wyłącznie Usługodawca – po zawarciu umowy importu, na adres e-mail podany przez klienta.',
    'Klient otrzymuje e-mail z jednorazowym linkiem i kodem, po czym ustawia własne hasło (min. 8 znaków). Hasło nie wygasa.',
    'Klient zobowiązuje się nie udostępniać hasła osobom trzecim. W razie podejrzenia, że ktoś poznał hasło, należy skorzystać z opcji „Nie pamiętam hasła” lub skontaktować się z biurem.',
    'W panelu klient widzi wyłącznie swoje auta. Informacje o statusie transportu i dokumentów mają charakter informacyjny i są aktualizowane przez biuro – wiążące terminy wynikają z umowy importu.',
    'Klient może pobierać udostępnione mu zdjęcia i dokumenty wyłącznie na własny użytek związany z pojazdem.']],
  ['§ 6. Zdjęcia wgrywane przez klienta', 'Klient może wgrywać do panelu zdjęcia auta potrzebne do wyceny rzeczoznawcy (zalecane minimum 20 zdjęć, formaty JPG, PNG, WEBP, HEIC, do 15 MB na plik). Zabronione jest wgrywanie treści bezprawnych, niezwiązanych z pojazdem lub naruszających prawa osób trzecich. Wgrywając zdjęcia, klient zgadza się na ich przekazanie rzeczoznawcy w celu wyceny.'],
  ['§ 7. Zasady korzystania z Serwisu', 'Zabronione jest dostarczanie treści o charakterze bezprawnym, podejmowanie prób nieuprawnionego dostępu do Serwisu lub kont innych osób, automatyczne wysyłanie formularzy oraz działania zakłócające pracę Serwisu.'],
  ['§ 8. Zakończenie korzystania z panelu', 'Klient może w każdej chwili poprosić o usunięcie konta, pisząc na biuro@jokercarsusa.pl. Usługodawca może usunąć konto po zakończeniu realizacji umowy importu i upływie okresu przechowywania danych opisanego w Polityce prywatności, a także zablokować konto w razie naruszenia Regulaminu.'],
  ['§ 9. Reklamacje', 'Reklamacje dotyczące działania Serwisu lub panelu klienta można zgłaszać na biuro@jokercarsusa.pl lub pisemnie na adres siedziby. Zgłoszenie powinno zawierać dane kontaktowe i opis problemu. Odpowiemy w ciągu 14 dni od otrzymania reklamacji.'],
  ['§ 10. Odpowiedzialność', 'Usługodawca dokłada starań, aby Serwis działał bez przerw i błędów, ale zastrzega możliwość czasowych przerw technicznych. Informacje o autach z aukcji (opisy, zdjęcia, przebiegi) pochodzą częściowo od domów aukcyjnych i sprzedawców w USA – Usługodawca weryfikuje je w miarę możliwości przed zakupem.'],
  ['§ 11. Dane osobowe', 'Zasady przetwarzania danych osobowych opisuje <a href="/polityka-prywatnosci/" style="color:inherit;text-decoration:underline">Polityka prywatności</a>.'],
  ['§ 12. Postanowienia końcowe', 'Usługodawca może zmienić Regulamin z ważnych przyczyn (np. zmiana przepisów lub funkcji Serwisu). Zmiany obowiązują od dnia publikacji na stronie, a klienci z kontem w panelu zostaną o nich poinformowani e-mailem. W sprawach nieuregulowanych stosuje się przepisy prawa polskiego. Konsument może skorzystać z pozasądowych sposobów rozwiązywania sporów, np. za pośrednictwem rzecznika konsumentów.']
]);

module.exports = {
  privacy: { body: privacy, desc: 'Polityka prywatności JOKER CARS USA: jakie dane przetwarzamy, w jakim celu, komu je przekazujemy, jak długo je przechowujemy i jakie masz prawa (RODO).' },
  terms: { path: '/regulamin/', title: 'Regulamin', desc: 'Regulamin serwisu jokercarsusa.pl i panelu klienta JOKER CARS USA: formularze, rezerwacje lawety i busa, konto klienta, reklamacje.', head: '', script: '', layout: 'page', body: terms }
};
