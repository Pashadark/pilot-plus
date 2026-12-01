import { describe, expect, it, vi } from 'vitest';

import { createDiadocClient } from './client';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });

describe('Diadoc API client', () => {
  it.each([
    ['TEST', 'https://diadoc-api-staging.kontur.ru'],
    ['PRODUCTION', 'https://diadoc-api.kontur.ru'],
  ] as const)('checks a box on the official %s host', async (environment, host) => {
    const fetchImpl = vi.fn().mockResolvedValue(json({ BoxId: 'box-1', Title: 'СУПА ПРО' }));
    const client = createDiadocClient({ environment, accessToken: 'secret-token', fetchImpl });

    await expect(client.getBox('box-1')).resolves.toMatchObject({ BoxId: 'box-1' });

    const request = fetchImpl.mock.calls[0]?.[0] as Request;
    expect(request.url).toBe(`${host}/GetBox?boxId=box-1`);
    expect(request.headers.get('authorization')).toBe('Bearer secret-token');
  });

  it('creates a nonformalized PDF draft without a recipient', async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValue(json({ MessageId: 'message-1', Entities: [{ EntityId: 'entity-1' }] }));
    const client = createDiadocClient({
      environment: 'PRODUCTION',
      accessToken: 'secret-token',
      fetchImpl,
    });

    await client.createDraft({
      boxId: 'box-1',
      fileName: 'contract.pdf',
      contentBase64: 'cGRm',
      operationId: 'operation-1',
    });

    const request = fetchImpl.mock.calls[0]?.[0] as Request;
    expect(request.url).toBe('https://diadoc-api.kontur.ru/V3/PostMessage?operationId=operation-1');
    expect(await request.json()).toEqual({
      FromBoxId: 'box-1',
      IsDraft: true,
      DocumentAttachments: [
        {
          SignedContent: { Content: 'cGRm' },
          TypeNamedId: 'Nonformalized',
          Metadata: [{ Key: 'FileName', Value: 'contract.pdf' }],
        },
      ],
    });
  });

  it.each([
    [401, 'INVALID_TOKEN'],
    [402, 'API_SUBSCRIPTION_REQUIRED'],
    [403, 'ACCESS_DENIED'],
    [404, 'BOX_NOT_FOUND'],
    [429, 'RATE_LIMITED'],
    [503, 'SERVICE_UNAVAILABLE'],
  ] as const)('maps HTTP %s to a safe error code', async (status, code) => {
    const fetchImpl = vi.fn().mockResolvedValue(json({ sensitive: 'must not leak' }, status));
    const client = createDiadocClient({
      environment: 'PRODUCTION',
      accessToken: 'secret-token',
      fetchImpl,
    });

    await expect(client.getBox('box-1')).rejects.toMatchObject({ code, status });
    await expect(client.getBox('box-1')).rejects.not.toThrow(/must not leak/u);
  });
});
