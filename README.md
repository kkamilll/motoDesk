# MotoDesk

[![CI](https://github.com/kkamilll/motoDesk/actions/workflows/ci.yml/badge.svg)](https://github.com/kkamilll/motoDesk/actions/workflows/ci.yml)

Strona warsztatu samochodowego z rezerwacją wizyt i śledzeniem naprawy oraz panel do zarządzania warsztatem.

**[Demo](https://kkamilll.github.io/motoDesk/)**: fikcyjne dane, bez zakładania konta.

![Panel warsztatu](docs/screenshot.png)

## Funkcje

- **Strona warsztatu:** cennik, rezerwacja online, status naprawy z akceptacją kosztorysu
- **Zlecenia:** tablica Kanban, protokół przyjęcia ze zdjęciami, kosztorys, czas pracy, wydruk A4
- **Klienci:** książka serwisowa pojazdów, przypomnienia, kalendarz
- **Warsztat:** magazyn części z automatycznymi stanami, stanowiska
- **Finanse:** raporty, eksport CSV, kopie zapasowe

## Uruchomienie

Wymaga Node.js 22.13 lub nowszego.

```bash
npm install
npm run dev    # http://localhost:3000
```

Panel: `/panel`, konto lokalne `admin@motodesk.pl` / `admin123`.

| Komenda | Opis |
| --- | --- |
| `npm test` | Testy API, bezpieczeństwa i wersji demo |
| `npm run test:e2e` | Testy w przeglądarce; wcześniej `npx playwright install chromium` |
| `npm run typecheck` | Kontrola typów |
| `npm run build` i `npm start` | Wersja produkcyjna |
| `npm run preview:demo` | Wersja z GitHub Pages na komputerze |

## Konfiguracja

Wzór: [`.env.example`](.env.example).

| Zmienna | Opis |
| --- | --- |
| `JWT_SECRET` | Klucz sesji, min. 32 losowe znaki; wymagany w produkcji |
| `SETUP_TOKEN` | Klucz do założenia pierwszego konta administratora |
| `MONGODB_URI` | MongoDB Atlas; bez niego działa SQLite w `data/` |
| `HOST`, `PORT` | Adres i port nasłuchu |
| `TRUST_PROXY` | `1` tylko za zewnętrznym proxy |
| `BACKUP_DIR`, `BACKUP_KEEP` | Katalog i liczba dziennych kopii (domyślnie 14) |

## Hosting

| | Gdzie | Baza | Co trzeba zrobić |
| --- | --- | --- | --- |
| **Teraz** | GitHub Pages (demo) | w przeglądarce | nic, publikuje się po `git push` |
| **Teraz** | Na komputerze | SQLite | `npm run dev` |
| **Może być** | Render | MongoDB Atlas | podłączyć repozytorium (`render.yaml`) i ustawić `MONGODB_URI` |
| **Może być** | Własny serwer (VPS) | SQLite | Docker, domena i HTTPS (Caddy) |

Krok po kroku: [docs/hosting.md](docs/hosting.md). Plany: [TODO.md](TODO.md).

## Bezpieczeństwo

Hasła haszowane scryptem, sesje w ciasteczkach HttpOnly, role `admin`, `doradca` i `mechanik`, blokada po 6 błędnych logowaniach, ochrona CSRF, CSP, limity zapytań, walidacja po stronie serwera i dziennik zdarzeń.

## Budowa

React 18, TypeScript, Tailwind CSS, Express 5, SQLite lub MongoDB.

```
server/routes/     API
server/services/   logika zleceń, import i eksport
server/db/         SQLite i MongoDB za wspólnym interfejsem
src/               interfejs
src/demo/          API działające w przeglądarce (GitHub Pages)
e2e/               testy w przeglądarce
```

## Autor i licencja

[Kamil](https://github.com/kkamilll). Licencja [MIT](LICENSE).
