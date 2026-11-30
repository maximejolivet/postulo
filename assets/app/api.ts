/** Client HTTP unique : même origine, jeton CSRF sur les mutations, erreurs normalisées en français. */

export class ApiError extends Error {
  readonly status: number;
  /** Erreurs par champ (422), telles que renvoyées par l'API. */
  readonly errors: Record<string, string>;

  constructor(status: number, message: string, errors: Record<string, string> = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.errors = errors;
  }
}

let csrfToken: string | null = null;

export function resetCsrfToken(): void {
  csrfToken = null;
}

async function getCsrfToken(): Promise<string> {
  if (csrfToken === null) {
    const response = await fetch('/api/csrf-token', { credentials: 'same-origin' });
    if (!response.ok) {
      throw new ApiError(response.status, 'Impossible de préparer la requête.');
    }
    const data = (await response.json()) as { token: string };
    csrfToken = data.token;
  }
  return csrfToken;
}

const MESSAGES: Record<number, string> = {
  401: 'Adresse email ou mot de passe incorrect.',
  403: 'Session expirée. Rechargez la page et réessayez.',
  404: 'Élément introuvable.',
  429: 'Trop de tentatives. Réessayez dans quelques minutes.',
  503: 'La recherche est momentanément indisponible. Le reste de l’application reste utilisable.',
};

interface ProblemBody {
  title?: unknown;
  errors?: unknown;
}

function parseErrors(value: unknown): Record<string, string> {
  if (typeof value !== 'object' || value === null) {
    return {};
  }
  return Object.fromEntries(Object.entries(value).filter(([, message]) => typeof message === 'string')) as Record<string, string>;
}

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export async function apiRequest<T>(path: string, options: { method?: HttpMethod; body?: unknown } = {}): Promise<T> {
  const method = options.method ?? 'GET';
  const headers: Record<string, string> = { Accept: 'application/json' };

  if (method !== 'GET') {
    headers['Content-Type'] = 'application/json';
    headers['X-CSRF-TOKEN'] = await getCsrfToken();
  }

  const response = await fetch(path, {
    method,
    headers,
    credentials: 'same-origin',
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });

  if (response.status === 204) {
    return undefined as T;
  }
  if (!response.ok) {
    if (response.status === 403) {
      resetCsrfToken();
    }
    const problem = (await response.json().catch(() => ({}))) as ProblemBody;
    const title = typeof problem.title === 'string' ? problem.title : undefined;
    const message = title ?? MESSAGES[response.status] ?? 'Une erreur est survenue. Réessayez.';
    throw new ApiError(response.status, message, parseErrors(problem.errors));
  }
  return (await response.json()) as T;
}
