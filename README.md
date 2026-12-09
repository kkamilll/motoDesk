# AutoSerwis Pro

Aplikacja webowa **2-w-1** dla warsztatu samochodowego: publiczna strona promocyjna z rezerwacją wizyt i śledzeniem napraw online oraz kompletny panel zarządzania warsztatem.

**Technologie:** React 18 · TypeScript · Tailwind CSS · Express · SQLite / MongoDB Atlas

---

## Kluczowe moduły
- **Strona główna (`/`)** — wizytówka warsztatu, cennik, galeria, rezerwacja wizyt online i Strefa Klienta (`/status/:kod`) z akceptacją kosztorysu.
- **Dyspozytornia (`/panel`)** — tablica Kanban (drag & drop), lista zleceń, przewodnik naprawy krok po kroku, raport dla klienta i wydruk A4/PDF.
- **Protokół 2D i Magazyn** — schemat uszkodzeń karoserii, kalkulator robocizny/części z automatycznym zdejmowaniem stanów magazynowych.
- **CRM, Historia i Przypomnienia** — trwała elektroniczna książka serwisowa pojazdów, przypomnienia serwisowe (SMS / e-mail / telefon), hala podnośników i raporty finansowe.

## Bezpieczeństwo
- Hasła hashowane `scrypt`, sesje JWT (`HS256`) wyłącznie w ciasteczkach `HttpOnly; SameSite=Strict; Secure`.
- Role (`admin`, `doradca`, `mechanik`), blokada po 6 błędnych logowaniach, brak publicznej rejestracji, dziennik audytu.
- Ochrona CSRF (`X-Requested-With`), walidacja i białe listy pól, CSP (`helmet`), `Referrer-Policy: no-referrer`, rate-limiting.

## Baza danych (SQLite lub MongoDB Atlas)
Aplikacja automatycznie wybiera silnik bazy danych:
- **SQLite** (`data/workshop.db`) — domyślnie lokalnie oraz na VPS (zero konfiguracji).
- **MongoDB Atlas** — aktywuje się automatycznie po ustawieniu zmiennej `MONGODB_URI` (idealne pod darmowy hosting Render / Railway).

## Funkcje panelu
Zlecenia (Kanban + lista), kalendarz wizyt i odbiorów, protokół przyjęcia ze zdjęciami, licznik czasu pracy, magazyn z automatycznym zdejmowaniem stanów, klienci i pojazdy, stanowiska, finanse, konta użytkowników z rolami, automatyczne kopie zapasowe, globalna wyszukiwarka, instalacja jako aplikacja (PWA).

## Uruchomienie lokalne
Wymagany **Node.js >= 22.5**.
```bash
npm install
npm run dev
```
Aplikacja: http://localhost:3000 (API działa na porcie 4000)

W trybie deweloperskim baza `data/workshop.db` wypełnia się danymi demo. Konto testowe: `admin@autoserwis.pl` / `admin123` (działa **tylko lokalnie** — w produkcji dane demo nie są tworzone).

Lokalny podgląd wersji produkcyjnej:
```bash
npm run build
npm start          # http://localhost:4000
```

## Wdrożenie na hosting
1. Skopiuj `.env.example` jako `.env` (lub ustaw zmienne w panelu hostingu):
   - `NODE_ENV=production`
   - `JWT_SECRET` — min. 32 losowe znaki (bez niego serwer nie wystartuje),
   - `SETUP_TOKEN` — jednorazowy klucz do założenia pierwszego konta administratora,
   - opcjonalnie `MONGODB_URI` (bez niego używana jest baza SQLite w `data/`).
2. `npm ci && npm run build && npm start`
3. Otwórz `/panel`, podaj `SETUP_TOKEN` i utwórz konto administratora.

**Render.com:** podłącz repozytorium jako **Blueprint** (`render.yaml`) — `JWT_SECRET` i `SETUP_TOKEN` wygenerują się same, wystarczy wkleić `MONGODB_URI` z MongoDB Atlas (darmowy plan Render nie ma trwałego dysku, więc SQLite by się kasował).

**VPS / Railway / MyDevil:** ustaw zmienne jak wyżej; przy SQLite zadbaj, by katalog `data/` był trwały.

**HTTPS jest wymagany** — na nim działają bezpieczne ciasteczka sesji i instalacja aplikacji (PWA).

Kopie zapasowe zapisują się codziennie w `data/backups` (zmienne `BACKUP_DIR`, `BACKUP_KEEP`, `BACKUP_DISABLED`); można je też pobrać w *Ustawieniach*.

## Autor i Licencja
Stworzone przez [Kamil](https://github.com/kkamilll). Udostępniane na licencji [MIT](./LICENSE).
