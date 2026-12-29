export class ApiError extends Error {
  readonly status: number;
  /** Ustawiane, gdy błąd został już pokazany użytkownikowi (toast). */
  handled = false;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

/** Wersja na GitHub Pages: bez serwera, z fikcyjnymi danymi w przeglądarce. */
export const IS_DEMO = import.meta.env.MODE === 'demo';

const CSRF_HEADER_VALUE = 'MotoDesk';

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  if (import.meta.env.MODE === 'demo') {
    const { demoRequest } = await import('../demo/backend');
    const { status, body } = await demoRequest(path, options.method, options.body as string | undefined);
    if (status >= 400) throw new ApiError((body as { error?: string }).error ?? `Błąd (${status})`, status);
    return body as T;
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Requested-With': CSRF_HEADER_VALUE,
    ...(options.headers as Record<string, string> | undefined)
  };

  let res: Response;
  try {
    res = await fetch(path, {
      ...options,
      headers,
      credentials: 'include'
    });
  } catch {
    throw new ApiError('Brak połączenia z serwerem. Sprawdź internet i spróbuj ponownie.', 0);
  }

  if (!res.ok) {
    let message = `Błąd serwera (${res.status})`;
    try {
      const data = (await res.json()) as { error?: string };
      if (data?.error) message = data.error;
    } catch {
      // ignore non-json error body
    }
    throw new ApiError(message, res.status);
  }

  if (res.status === 204) {
    return undefined as T;
  }

  return (await res.json()) as T;
}
