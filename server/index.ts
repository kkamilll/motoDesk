import './env.js';
import { initDatabase, closeDatabase } from './db/index.js';
import { scheduleBackups } from './backups.js';
import { IS_PROD, SETUP_TOKEN } from './config.js';
import { createApp } from './app.js';

const PORT = Number(process.env.PORT) || 4000;
/** Lokalnie nasłuchujemy tylko na tym komputerze: baza demo ma publicznie znane hasło. */
const HOST = process.env.HOST || (IS_PROD ? '0.0.0.0' : '127.0.0.1');

async function start(): Promise<void> {
  const repo = await initDatabase();
  scheduleBackups(repo);

  if (IS_PROD && (await repo.countUsers()) === 0) {
    console.warn(
      SETUP_TOKEN
        ? '[SETUP] Brak kont. Otwórz /panel i utwórz administratora, podając klucz SETUP_TOKEN.'
        : '[SETUP] Brak kont i brak SETUP_TOKEN - ustaw SETUP_TOKEN lub DEFAULT_ADMIN_EMAIL/DEFAULT_ADMIN_PASSWORD, aby móc się zalogować.'
    );
  }

  const app = createApp();
  const server = app.listen(PORT, HOST, () => {
    console.log(
      `🔧 MotoDesk Server działa na http://localhost:${PORT} (${IS_PROD ? 'PRODUCTION' : 'DEV'} • Baza: ${repo.engine})`
    );
  });

  function shutdown(signal: string): void {
    console.log(`Otrzymano ${signal} - zamykanie serwera i bazy ${repo.engine}...`);
    server.close(() => {
      void closeDatabase().finally(() => process.exit(0));
    });
    // Zawieszone połączenie nie może blokować restartu na hostingu
    setTimeout(() => process.exit(1), 10_000).unref();
  }

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

start().catch((err) => {
  console.error('[FATAL] Nie udało się uruchomić serwera:', err);
  process.exit(1);
});
