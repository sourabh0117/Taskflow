import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ApiError, apiRequest } from '../src/api/client.js';
import { createAuthorizedRequest } from '../src/auth/session.js';

const setup = (impl) => {
  let expired = 0;
  const request = createAuthorizedRequest(impl, () => expired++);
  return { request, expired: () => expired };
};
const failWith = (status) => async () => {
  throw new ApiError('nope', status);
};

describe('session expiry', () => {
  it('reports a 401 from a protected call and still rejects', async () => {
    const { request, expired } = setup(failWith(401));

    await assert.rejects(request('/projects'), { status: 401 });
    assert.equal(expired(), 1);
  });

  it('leaves the session alone for other failures', async () => {
    for (const status of [0, 400, 403, 404, 500, 502]) {
      const { request, expired } = setup(failWith(status));

      await assert.rejects(request('/projects'), { status });
      assert.equal(expired(), 0, String(status));
    }
  });

  it('passes successful responses and arguments through', async () => {
    const { request, expired } = setup(async (path, options) => ({ path, options }));

    assert.deepEqual(await request('/x', { method: 'POST' }), {
      path: '/x',
      options: { method: 'POST' },
    });
    assert.equal(expired(), 0);
  });

  it('keeps the normal message for a wrong password, which bypasses the wrapper', async (t) => {
    t.mock.method(globalThis, 'fetch', async () =>
      Response.json({ message: 'Invalid email or password' }, { status: 401 }),
    );

    await assert.rejects(apiRequest('/auth/login', { method: 'POST', body: {} }), {
      message: 'Invalid email or password',
    });
  });
});
