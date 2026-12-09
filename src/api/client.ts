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

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Requested-With': 'AutoSerwisPro',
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
