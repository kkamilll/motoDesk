import type { WorkshopRepository } from './types.js';

let active: WorkshopRepository | null = null;

export function setRepo(repo: WorkshopRepository | null): void {
  active = repo;
}

/** Baza używana przez trasy API. Nie zna silnika, dzięki czemu te same trasy działają w wersji demo w przeglądarce. */
export function getRepo(): WorkshopRepository {
  if (!active) throw new Error('Baza nie została zainicjalizowana - najpierw wywołaj initDatabase().');
  return active;
}
