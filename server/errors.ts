/** Błąd, którego treść i status są bezpieczne do pokazania klientowi API. */
export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string
  ) {
    super(message);
    this.name = 'HttpError';
  }
}

/** Niepoprawne dane wejściowe (HTTP 400). */
export class ValidationError extends HttpError {
  constructor(message: string) {
    super(400, message);
    this.name = 'ValidationError';
  }
}

/** Zwraca zasób albo przerywa żądanie odpowiedzią 404. */
export function found<T>(value: T | undefined, message: string): T {
  if (value === undefined) throw new HttpError(404, message);
  return value;
}
