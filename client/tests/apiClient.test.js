import assert from 'node:assert/strict';
import { afterEach, describe, it, mock } from 'node:test';
import { apiRequest } from '../src/api/client.js';

const stubFetch = (impl) => mock.method(globalThis, 'fetch', impl);

describe('apiRequest', () => {
  afterEach(() => mock.restoreAll());

  it('prefixes /api and returns parsed JSON', async () => {
    const fetchMock = stubFetch(async () => Response.json({ success: true }));

    assert.deepEqual(await apiRequest('/health'), { success: true });
    assert.equal(fetchMock.mock.calls[0].arguments[0], '/api/health');
  });

  it('serialises the body as JSON', async () => {
    const fetchMock = stubFetch(async () => Response.json({}));

    await apiRequest('/x', { method: 'POST', body: { a: 1 } });

    const [, options] = fetchMock.mock.calls[0].arguments;
    assert.equal(options.body, '{"a":1}');
    assert.equal(options.headers['Content-Type'], 'application/json');
  });

  it('throws the server message with the status', async () => {
    stubFetch(async () => Response.json({ message: 'Nope' }, { status: 400 }));

    await assert.rejects(apiRequest('/x'), { name: 'ApiError', message: 'Nope', status: 400 });
  });

  it('handles a non-JSON error response', async () => {
    stubFetch(async () => new Response('<html>', { status: 502 }));

    await assert.rejects(apiRequest('/x'), {
      status: 502,
      message: 'The server is not responding. Please try again.',
    });
  });

  it('passes through an abort while reading the body', async () => {
    stubFetch(async () => ({
      ok: true,
      json: async () => {
        throw new DOMException('aborted', 'AbortError');
      },
    }));

    await assert.rejects(apiRequest('/x'), { name: 'AbortError' });
  });

  it('reports network failures', async () => {
    stubFetch(async () => {
      throw new TypeError('fetch failed');
    });

    await assert.rejects(apiRequest('/x'), { message: 'Cannot reach the server', status: 0 });
  });
});
