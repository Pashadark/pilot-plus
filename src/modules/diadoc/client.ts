export type DiadocEnvironment = 'TEST' | 'PRODUCTION';

export type DiadocErrorCode =
  | 'INVALID_REQUEST'
  | 'INVALID_TOKEN'
  | 'API_SUBSCRIPTION_REQUIRED'
  | 'ACCESS_DENIED'
  | 'BOX_NOT_FOUND'
  | 'RATE_LIMITED'
  | 'SERVICE_UNAVAILABLE'
  | 'INVALID_RESPONSE'
  | 'TIMEOUT';

type DiadocClientOptions = {
  environment: DiadocEnvironment;
  accessToken: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
};

type CreateDraftInput = {
  boxId: string;
  fileName: string;
  contentBase64: string;
  operationId: string;
};

const BASE_URLS: Record<DiadocEnvironment, string> = {
  TEST: 'https://diadoc-api-staging.kontur.ru',
  PRODUCTION: 'https://diadoc-api.kontur.ru',
};

export class DiadocApiError extends Error {
  constructor(
    public readonly code: DiadocErrorCode,
    public readonly status?: number,
  ) {
    super(code);
    this.name = 'DiadocApiError';
  }
}

export function createDiadocClient(options: DiadocClientOptions) {
  const fetchImpl = options.fetchImpl ?? fetch;
  const baseUrl = BASE_URLS[options.environment];
  const timeoutMs = options.timeoutMs ?? 15_000;

  async function request(path: string, init?: RequestInit): Promise<unknown> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    const apiRequest = new Request(`${baseUrl}${path}`, {
      ...init,
      headers: {
        accept: 'application/json',
        authorization: `Bearer ${options.accessToken}`,
        ...init?.headers,
      },
      signal: controller.signal,
    });

    try {
      const response = await fetchImpl(apiRequest);
      if (!response.ok) throwForStatus(response.status);
      try {
        return await response.json();
      } catch {
        throw new DiadocApiError('INVALID_RESPONSE', response.status);
      }
    } catch (error) {
      if (error instanceof DiadocApiError) throw error;
      if (controller.signal.aborted) throw new DiadocApiError('TIMEOUT');
      throw new DiadocApiError('SERVICE_UNAVAILABLE');
    } finally {
      clearTimeout(timeout);
    }
  }

  return {
    async getBox(boxId: string) {
      return request(`/GetBox?boxId=${encodeURIComponent(boxId)}`);
    },

    async createDraft(input: CreateDraftInput) {
      return request(`/V3/PostMessage?operationId=${encodeURIComponent(input.operationId)}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          FromBoxId: input.boxId,
          IsDraft: true,
          DocumentAttachments: [
            {
              SignedContent: { Content: input.contentBase64 },
              TypeNamedId: 'Nonformalized',
              Metadata: [{ Key: 'FileName', Value: input.fileName }],
            },
          ],
        }),
      });
    },

    async getNewEvents(boxId: string, afterIndexKey?: string) {
      const query = new URLSearchParams({ boxId });
      if (afterIndexKey) query.set('afterIndexKey', afterIndexKey);
      return request(`/V8/GetNewEvents?${query.toString()}`);
    },
  };
}

function throwForStatus(status: number): never {
  if (status === 400) throw new DiadocApiError('INVALID_REQUEST', status);
  if (status === 401) throw new DiadocApiError('INVALID_TOKEN', status);
  if (status === 402) throw new DiadocApiError('API_SUBSCRIPTION_REQUIRED', status);
  if (status === 403) throw new DiadocApiError('ACCESS_DENIED', status);
  if (status === 404) throw new DiadocApiError('BOX_NOT_FOUND', status);
  if (status === 429) throw new DiadocApiError('RATE_LIMITED', status);
  if (status >= 500) throw new DiadocApiError('SERVICE_UNAVAILABLE', status);
  throw new DiadocApiError('INVALID_REQUEST', status);
}
