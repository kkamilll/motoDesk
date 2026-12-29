import { createMongoConnection } from './mongo.js';
import { createSqliteConnection } from './sqlite.js';
import { getRepo, setRepo } from './repo.js';
import { seedIfEmpty } from './seed.js';
import type { DatabaseConnection, WorkshopRepository } from './types.js';

export { getRepo };
export type { WorkshopRepository } from './types.js';

let active: DatabaseConnection | null = null;

/** Wybiera silnik bazy: MongoDB, gdy ustawiono MONGODB_URI, w przeciwnym razie plik SQLite. */
export async function initDatabase(): Promise<WorkshopRepository> {
  if (active) return active.repo;
  const mongoUri = process.env.MONGODB_URI?.trim();
  const connection = mongoUri ? await createMongoConnection(mongoUri) : createSqliteConnection();
  await seedIfEmpty(connection.repo);
  active = connection;
  setRepo(connection.repo);
  return connection.repo;
}

export async function closeDatabase(): Promise<void> {
  await active?.close();
  active = null;
  setRepo(null);
}
