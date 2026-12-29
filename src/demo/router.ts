/**
 * Minimalny odpowiednik Routera z Express. W wersji demo Vite podstawia go za pakiet `express`,
 * więc trasy z katalogu server/routes działają w przeglądarce bez zmian.
 */
export interface DemoRequest {
  method: string;
  path: string;
  params: Record<string, string>;
  body: unknown;
  user?: { userId: string; name: string; email: string; role: string };
}

export class DemoResponse {
  statusCode = 200;
  body: unknown;

  status(code: number): this {
    this.statusCode = code;
    return this;
  }
  json(body: unknown): this {
    this.body = body;
    return this;
  }
}

type Handler = (req: DemoRequest, res: DemoResponse, next: () => void) => unknown;

function matchPath(pattern: string, path: string): Record<string, string> | null {
  const expected = pattern.split('/');
  const actual = path.split('/');
  if (expected.length !== actual.length) return null;
  const params: Record<string, string> = {};
  for (const [i, part] of expected.entries()) {
    if (part.startsWith(':')) params[part.slice(1)] = decodeURIComponent(actual[i]);
    else if (part !== actual[i]) return null;
  }
  return params;
}

export class DemoRouter {
  private routes: Array<{ method: string; pattern: string; handlers: Handler[] }> = [];

  private add(method: string) {
    return (pattern: string, ...handlers: Handler[]): void => {
      this.routes.push({ method, pattern, handlers });
    };
  }
  get = this.add('GET');
  post = this.add('POST');
  put = this.add('PUT');
  patch = this.add('PATCH');
  delete = this.add('DELETE');

  /** Zwraca odpowiedź albo null, gdy router nie ma takiej trasy. */
  async handle(req: DemoRequest): Promise<DemoResponse | null> {
    for (const route of this.routes) {
      const params = route.method === req.method ? matchPath(route.pattern, req.path) : null;
      if (!params) continue;
      const res = new DemoResponse();
      for (const handler of route.handlers) {
        let passed = false;
        await handler({ ...req, params }, res, () => {
          passed = true;
        });
        if (!passed) break;
      }
      return res;
    }
    return null;
  }
}

export const Router = (): DemoRouter => new DemoRouter();
