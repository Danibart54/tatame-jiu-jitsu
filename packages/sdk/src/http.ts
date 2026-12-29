export type ApiSession = {
  origin: string;
  token: (refresh: boolean) => Promise<string | null>;
};
let session: ApiSession | undefined;
export function configureTatame(config: ApiSession) {
  const url = new URL(config.origin);
  if (
    url.origin !== config.origin ||
    !(
      url.protocol === 'https:' ||
      (url.protocol === 'http:' &&
        ['localhost', '127.0.0.1'].includes(url.hostname))
    )
  )
    throw new Error('Origem da API inválida');
  session = config;
}
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly details: unknown,
  ) {
    super('Tatame HTTP ' + status);
  }
}
export async function send<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const config = session;
  if (
    !config ||
    !path.startsWith('/api/v1/') ||
    new URL(path, config.origin).origin !== config.origin
  )
    throw new Error('Configure a API do Tatame');
  for (const refresh of [false, true]) {
    const headers = new Headers(options.headers);
    const token = await config.token(refresh);
    if (config !== session) throw new Error('Sessão alterada');
    headers.delete('Authorization');
    if (token) headers.set('Authorization', 'Bearer ' + token);
    const response = await fetch(config.origin + path, {
      ...options,
      headers,
      credentials: 'omit',
      redirect: 'error',
    });
    if (config !== session) throw new Error('Sessão alterada');
    if (response.status === 401 && token && !refresh) continue;
    const data =
      response.status === 204
        ? undefined
        : response.headers.get('content-type')?.includes('text/plain')
          ? await response.text()
          : await response.json().catch(() => null);
    if (config !== session) throw new Error('Sessão alterada');
    if (!response.ok) throw new ApiError(response.status, data);
    return data as T;
  }
  throw new ApiError(401, null);
}
