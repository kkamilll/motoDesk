# Hosting

## Porównanie

Wszystkie wersje działają z jednego kodu:

| | GitHub Pages (demo) | Render + MongoDB Atlas | Własny serwer (VPS) |
| --- | --- | --- | --- |
| Do czego | pokazanie projektu | prawdziwy warsztat | prawdziwy warsztat |
| Dane | fikcyjne, w przeglądarce każdego odwiedzającego | wspólna baza MongoDB | wspólna baza SQLite na dysku |
| Zmiany w kodzie | nie | nie, wystarczy `MONGODB_URI` | nie |
| Logowanie | wybór roli, bez hasła | konta z hasłami | konta z hasłami |
| HTTPS | jest | jest | Caddy lub Nginx |
| Aktualizacja | po każdym `git push` | po każdym `git push` | ręcznie |

Na komputerze działa to samo co na VPS: SQLite, czyli jeden plik w katalogu `data/`, bez osobnego serwera bazy.

GitHub Pages przechowuje tylko pliki i nie uruchomi serwera ani bazy. Dlatego demo wykonuje te same trasy API w przeglądarce. **Nie używaj go do prawdziwych danych:** pracownicy nie widzą zmian innych osób, a rezerwacja klienta nie dotrze do warsztatu.

## GitHub Pages

1. W repozytorium otwórz **Settings > Pages** i w polu **Source** wybierz **GitHub Actions**.
2. Wyślij zmiany na gałąź `main`. Workflow `pages.yml` uruchomi testy i opublikuje stronę.
3. Adres to `https://<użytkownik>.github.io/<repozytorium>/`. Zmiana nazwy repozytorium zmienia też adres.

Podgląd na komputerze: `npm run preview:demo`, potem `http://localhost:4173`.

## Render + MongoDB Atlas

Darmowy Render nie ma trwałego dysku, więc plik SQLite zniknąłby po restarcie. Dane trzyma MongoDB Atlas.

1. W [MongoDB Atlas](https://www.mongodb.com/atlas) utwórz darmowy klaster i użytkownika bazy z długim, losowym hasłem.
2. W Network Access zezwól na adresy wychodzące Rendera (w usłudze: **Connect > Outbound**) i skopiuj adres połączenia.
3. W [Render](https://render.com) wybierz **New > Blueprint** i wskaż repozytorium. Ustawienia pochodzą z `render.yaml`.
4. Wklej adres połączenia jako `MONGODB_URI`. Nie zapisuj go w kodzie, bo zawiera hasło.
5. Otwórz `/panel` i załóż konto administratora kluczem `SETUP_TOKEN` z zakładki **Environment**.

## Własny serwer (VPS)

```bash
git clone https://github.com/kkamilll/MotoDesk.git motodesk
cd motodesk
cp .env.example .env
nano .env                       # wpisz JWT_SECRET i SETUP_TOKEN
docker compose up -d --build
```

Losową wartość dla każdego z nich da `openssl rand -hex 48`.

HTTPS zapewni [Caddy](https://caddyserver.com/), który sam pobiera certyfikat. W `Caddyfile`:

```
warsztat.example.pl {
  reverse_proxy 127.0.0.1:4000
}
```

Otwórz `/panel` i załóż konto administratora kluczem `SETUP_TOKEN`. Aktualizacja: `git pull`, potem `docker compose up -d --build`. Dane zostają w wolumenie.

Bez Dockera ustaw w `.env` także `HOST=127.0.0.1`, uruchom `npm ci && npm run build && npm start` i dodaj usługę w systemd lub pm2.

## Przeniesienie danych

W **Finanse** wyeksportuj kopię JSON na starym adresie i zaimportuj ją na nowym. Działa to też między demo a serwerem. Kopia nie zawiera kont ani zdjęć.

## Po wdrożeniu

- Bez HTTPS logowanie nie zadziała, bo ciasteczko sesji jest wysyłane tylko szyfrowanym połączeniem.
- Uruchamiaj jedną kopię aplikacji na jednej bazie.
- Kopie JSON z `data/backups` zapisuj poza serwerem. Na darmowym Renderze znikają po restarcie.
- Pełna kopia ze zdjęciami i kontami: `mongodump` albo katalog `data/` skopiowany przy zatrzymanej aplikacji.
- Strona i API muszą działać pod jednym adresem. Demo z GitHub Pages nie połączy się z serwerem.
