import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, beforeEach, describe, it } from 'node:test';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { User } from '../src/models/user.model.js';

const auth = {
  jwtSecret: 'test-only-secret-that-is-long-enough!',
  ttlSeconds: 3600,
  secureCookie: true,
};
const ada = { name: 'Ada', email: 'ada@example.com', password: 'correct-horse' };
const wrong = { email: ada.email, password: 'wrong-password' };

let mongo;
let clientDir;

before(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri('taskflow-test'));
  await User.init();

  // A stand-in for client/dist, so the test does not depend on a build.
  clientDir = await mkdtemp(join(tmpdir(), 'taskflow-client-'));
  await mkdir(join(clientDir, 'assets'));
  await writeFile(join(clientDir, 'index.html'), '<!doctype html><title>fixture</title>');
  await writeFile(join(clientDir, 'assets', 'app-abc123.js'), 'console.log(1)');
});

after(async () => {
  await mongoose.disconnect();
  await mongo?.stop();
  if (clientDir) await rm(clientDir, { recursive: true, force: true });
});

beforeEach(() => User.deleteMany({}));

describe('rate limiting', () => {
  const limited = () =>
    createApp({ auth, rateLimits: { loginLimit: 3, registerLimit: 2 } });
  const login = (app, body) => request(app).post('/api/auth/login').send(body);

  it('blocks login after repeated failures, with a clear message', async () => {
    const app = limited();
    await request(app).post('/api/auth/register').send(ada).expect(201);
    for (let i = 0; i < 3; i++) await login(app, wrong).expect(401);

    const res = await login(app, ada).expect(429);

    assert.deepEqual(res.body, {
      success: false,
      message: 'Too many login attempts. Try again in 15 minutes.',
    });
    assert.ok(Number(res.headers['retry-after']) > 0);
    // Path variants reach the same route, so they must hit the same limiter.
    await request(app).post('/API/Auth/Login/').send(ada).expect(429);
  });

  it('does not count successful logins', async () => {
    const app = limited();
    await request(app).post('/api/auth/register').send(ada).expect(201);

    for (let i = 0; i < 6; i++) await login(app, ada).expect(200);
    await login(app, wrong).expect(401);
  });

  it('limits registration attempts, leaving other routes alone', async () => {
    const app = limited();
    const register = () => request(app).post('/api/auth/register').send({});
    await register().expect(400);
    await register().expect(400);

    const res = await register().expect(429);

    assert.match(res.body.message, /Too many registration attempts. Try again in 60 minutes/);
    await login(app, wrong).expect(401);
    await request(app).get('/api/auth/me').expect(401);
  });

  it('ignores a spoofed X-Forwarded-For unless a proxy is trusted', async () => {
    const attempt = (app, ip) => login(app, wrong).set('X-Forwarded-For', ip);

    const direct = limited();
    for (let i = 0; i < 3; i++) await attempt(direct, `10.0.0.${i}`).expect(401);
    await attempt(direct, '10.0.0.9').expect(429);

    const proxied = createApp({ auth, rateLimits: { loginLimit: 1 }, trustProxy: 1 });
    await attempt(proxied, '10.0.0.1').expect(401);
    await attempt(proxied, '10.0.0.1').expect(429);
    await attempt(proxied, '10.0.0.2').expect(401);
  });
});

describe('hardening', () => {
  it('sets Secure, HttpOnly cookies in production mode', async () => {
    const res = await request(createApp({ auth })).post('/api/auth/register').send(ada);

    assert.match(res.headers['set-cookie'][0], /HttpOnly; Secure; SameSite=Lax/);
  });

  it('sends a content security policy', async () => {
    const res = await request(createApp({ auth })).get('/api/nope');

    assert.match(res.headers['content-security-policy'], /default-src 'self'/);
    assert.match(res.headers['content-security-policy'], /script-src 'self'/);
  });

  it('rejects bodies over 20kb', async () => {
    await request(createApp({ auth }))
      .post('/api/auth/login')
      .send({ email: 'x'.repeat(25_000) })
      .expect(413);
  });

  it('never leaks a stack trace or internal message', async (t) => {
    t.mock.method(console, 'error', () => {});
    t.mock.method(User, 'findOne', () => {
      throw new Error('secret internal detail at /srv/app');
    });

    const res = await request(createApp({ auth })).post('/api/auth/login').send(wrong).expect(500);

    assert.deepEqual(res.body, { success: false, message: 'Internal server error' });
  });

  it('hides messages from unexpected 4xx errors', async (t) => {
    t.mock.method(User, 'findOne', () => {
      throw Object.assign(new Error('ENOENT /home/x'), { status: 404 });
    });

    const res = await request(createApp({ auth })).post('/api/auth/login').send(wrong).expect(404);

    assert.equal(res.body.message, 'Not found');
  });
});

describe('production client serving', () => {
  const app = () => createApp({ auth, clientDir });

  it('serves index.html for the root and for client routes on refresh', async () => {
    for (const path of ['/', '/projects', '/projects/abc123/edit', '/login']) {
      const res = await request(app()).get(path).set('Accept', 'text/html').expect(200);
      assert.match(res.text, /fixture/, path);
      assert.equal(res.headers['cache-control'], 'no-cache');
    }
  });

  it('serves hashed assets with long-term caching', async () => {
    const res = await request(app()).get('/assets/app-abc123.js').expect(200);

    assert.match(res.headers['cache-control'], /immutable/);
  });

  it('keeps unknown API paths as JSON 404s', async () => {
    for (const path of ['/api', '/api/nope', '/api/projects-typo']) {
      const res = await request(app()).get(path).set('Accept', 'text/html').expect(404);
      assert.equal(res.body.success, false, path);
    }
  });

  it('returns 404 for missing assets and non-GET requests', async () => {
    const res = await request(app()).get('/assets/missing.js').expect(404);
    assert.doesNotMatch(res.text, /fixture/);
    await request(app()).post('/projects').expect(404);
    await request(app()).get('/x').set('Accept', 'application/json').expect(404);
  });

  it('does not serve files outside the build folder', async () => {
    const res = await request(app()).get('/%2e%2e/%2e%2e/etc/passwd');

    assert.doesNotMatch(res.text, /root:/);
  });

  it('fails clearly when the client has not been built', () => {
    assert.throws(() => createApp({ auth, clientDir: join(clientDir, 'nope') }), /Client build not found/);
  });
});
