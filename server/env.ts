import 'dotenv/config';

/**
 * Importowany jako pierwszy moduł serwera. Zbudowana wersja (dist-server) bez jawnego NODE_ENV
 * działa w trybie produkcyjnym - zapomniana zmienna nie może włączyć na hostingu konta demo.
 */
if (!process.env.NODE_ENV) {
  process.env.NODE_ENV = import.meta.url.includes('/dist-server/') ? 'production' : 'development';
}
