/** Wersja na GitHub Pages działa w podkatalogu (np. /MotoDesk/), a na serwerze w katalogu głównym. */
const BASE = import.meta.env.BASE_URL.replace(/\/$/, '');

/** Adres w aplikacji, np. appUrl('/panel') → „/MotoDesk/panel”. */
export const appUrl = (path: string): string => BASE + path;

/** Bieżąca ścieżka bez podkatalogu, w którym działa aplikacja. */
export function currentPath(): string {
  const { pathname } = window.location;
  return BASE && pathname.startsWith(BASE) ? pathname.slice(BASE.length) || '/' : pathname;
}

/** Pełny link do podglądu naprawy, wysyłany klientowi. */
export const trackingUrl = (code: string): string =>
  `${window.location.origin}${appUrl(`/status/${encodeURIComponent(code)}`)}`;
