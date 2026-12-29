# TODO

## Demo na GitHub Pages

- [ ] **Settings > Pages > Source: GitHub Actions** (przed wysłaniem zmian, inaczej publikacja się nie uda)
- [ ] Wysłać zmiany na `main` i sprawdzić https://kkamilll.github.io/MotoDesk/
- [ ] Dodać adres demo w opisie repozytorium

## Hosting

Kroki: [docs/hosting.md](docs/hosting.md). Kodu nie trzeba zmieniać, tylko ustawienia.

- [ ] Wybrać: Render + MongoDB Atlas (na start) albo VPS z Dockerem
- [ ] Wdrożyć i sprawdzić na żywo (Render, Atlas i Docker nie były jeszcze testowane)
- [ ] Podpiąć własną domenę
- [ ] Zapisywać kopie bazy poza serwerem i raz sprawdzić odtworzenie
- [ ] Monitoring: UptimeRobot na `/api/health`, błędy np. w Sentry

## Przed produkcją

- [ ] Zdecydować, czy mechanik ma widzieć dane klientów i ceny zakupu części (teraz widzi)
- [ ] RODO: polityka prywatności, czas przechowywania danych, umowa powierzenia z hostingiem
- [ ] Usuwanie starych wpisów z dziennika zdarzeń i starych rezerwacji (zawierają numery telefonów)
- [ ] Logowanie dwuetapowe dla administratora

## Pomysły

- [ ] E-mail i SMS: potwierdzenie wizyty, link do statusu, auto gotowe do odbioru
- [ ] Faktury i KSeF przez zewnętrzny program (np. Fakturownia, inFakt)
- [ ] Zdjęcia w osobnym magazynie plików (S3, R2), gdy zaczną zajmować dużo miejsca w bazie
- [ ] Dane pojazdu po numerze VIN
- [ ] Kilka oddziałów warsztatu
