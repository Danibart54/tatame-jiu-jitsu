import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tatame, configureTatame, ApiError } from '../src/index';
test('renova uma vez, preserva o corpo e recusa sessões trocadas', async (t) => {
  const bodies: unknown[] = [];
  const fetch = t.mock.method(
    globalThis,
    'fetch',
    async (url: string, opts: RequestInit) => {
      assert.equal(url, 'https://example.org/api/v1/training');
      bodies.push(opts.body);
      return Response.json({version:1}, {
        status:
          (opts.headers as Headers).get('Authorization') === 'Bearer novo'
            ? 200
            : 401,
      });
    },
  );
  configureTatame({
    origin: 'https://example.org',
    token: async (fresh) => (fresh ? 'novo' : 'antigo'),
  });
  const body = {
    date: '2026-01-01',
    id: 'x',
    operationId: 'y',
    durationMinutes: 10,
  };
  assert.equal((await tatame.training.create(body)).version, 1);
  assert.equal(bodies[0], bodies[1]);
  configureTatame({ origin: 'https://example.org', token: async () => null });
  await assert.rejects(tatame.training.create(body), ApiError);
  assert.equal(fetch.mock.callCount(), 3);
  const pending = tatame.training.create(body);
  configureTatame({ origin: 'https://example.org', token: async () => null });
  await assert.rejects(pending, /Sessão/);
});
