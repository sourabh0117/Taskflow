import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ApiError, apiRequest } from '../src/api/client.js';
import { loadSession, redirectTarget } from '../src/auth/session.js';

const failWith = (error) => async () => {
  throw error;
};

describe('loadSession', () => {
  it('returns the signed-in user', async () => {
    const session = await loadSession(async () => ({ user: { name: 'Ada' } }));

    assert.deepEqual(session, { status: 'authenticated', user: { name: 'Ada' } });
  });

  it('treats 401 as signed out', async () => {
    const session = await loadSession(failWith(new ApiError('no', 401)));

    assert.equal(session.status, 'guest');
  });

  it('does not treat outages as signed out', async () => {
    for (const status of [0, 500, 502]) {
      const session = await loadSession(failWith(new ApiError('down', status)));
      assert.equal(session.status, 'error');
    }
  });

  it('passes aborts through', async () => {
    const abort = new DOMException('aborted', 'AbortError');

    await assert.rejects(loadSession(failWith(abort)), { name: 'AbortError' });
  });
});

describe('redirectTarget', () => {
  it('defaults to the home page', () => {
    assert.equal(redirectTarget(null), '/');
  });

  it('restores the requested path, query and hash', () => {
    const from = { pathname: '/projects', search: '?q=1', hash: '#top' };

    assert.equal(redirectTarget({ from }), '/projects?q=1#top');
  });
});

describe('apiRequest errors', () => {
  it('exposes field errors from the server', async (t) => {
    t.mock.method(globalThis, 'fetch', async () =>
      Response.json({ message: 'Validation failed', errors: { email: 'Bad' } }, { status: 400 }),
    );

    await assert.rejects(apiRequest('/x'), { errors: { email: 'Bad' } });
  });
});
