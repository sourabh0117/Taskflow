import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import jwt from 'jsonwebtoken';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { User } from '../src/models/user.model.js';
import { COOKIE_NAME } from '../src/utils/session.js';

// Uses a throwaway in-memory database. Never loads .env or touches Atlas.
const auth = {
  jwtSecret: 'test-only-secret-that-is-long-enough!',
  ttlSeconds: 3600,
  secureCookie: false,
};
const app = createApp({ auth });
const ada = { name: 'Ada Lovelace', email: 'ada@example.com', password: 'correct-horse' };

let mongo;

before(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri('taskflow-test'));
  await User.init();
});

after(async () => {
  await mongoose.disconnect();
  await mongo?.stop();
});

beforeEach(() => User.deleteMany({}));

const register = (body = ada) => request(app).post('/api/auth/register').send(body);
const login = (body) => request(app).post('/api/auth/login').send(body);
const me = (cookie) => {
  const req = request(app).get('/api/auth/me');
  return cookie ? req.set('Cookie', cookie) : req;
};
const sessionCookie = (res) => res.headers['set-cookie']?.[0] ?? '';
const tokenCookie = (token) => `${COOKIE_NAME}=${token}`;

const assertNoSecrets = (res) => {
  const body = JSON.stringify(res.body);
  assert.doesNotMatch(body, /passwordHash|password"|\$2[aby]\$|eyJ/);
};

describe('POST /api/auth/register', () => {
  it('creates the user, hashes the password and signs in', async () => {
    const res = await register({ ...ada, email: '  ADA@Example.com ' });

    assert.equal(res.status, 201);
    assert.deepEqual(Object.keys(res.body.user).sort(), ['createdAt', 'email', 'id', 'name']);
    assert.equal(res.body.user.email, 'ada@example.com');
    assertNoSecrets(res);

    const stored = await User.findOne().select('+passwordHash');
    assert.notEqual(stored.passwordHash, ada.password);
    assert.match(stored.passwordHash, /^\$2[aby]\$12\$/);
    assert.equal((await me(sessionCookie(res))).status, 200);
  });

  it('ignores fields the client must not set', async () => {
    const res = await register({ ...ada, _id: '000000000000000000000001', role: 'admin' });

    assert.equal(res.status, 201);
    assert.notEqual(res.body.user.id, '000000000000000000000001');
  });

  it('returns 409 for a duplicate email, ignoring case', async () => {
    await register();
    const res = await register({ ...ada, email: 'ADA@EXAMPLE.COM' });

    assert.equal(res.status, 409);
    assert.ok(res.body.errors.email);
    assert.equal(sessionCookie(res), '');
    assert.equal(await User.countDocuments(), 1);
  });

  it('creates only one account for simultaneous requests', async () => {
    const results = await Promise.all([register(), register(), register()]);

    assert.deepEqual(results.map((r) => r.status).sort(), [201, 409, 409]);
    assert.equal(await User.countDocuments(), 1);
  });

  const invalid = [
    ['a short name', { name: 'A' }, 'name'],
    ['a bad email', { email: 'nope' }, 'email'],
    ['an object as email', { email: { $ne: null } }, 'email'],
    ['a short password', { password: 'short' }, 'password'],
    ['a password over 72 bytes', { password: 'é'.repeat(37) }, 'password'],
  ];

  for (const [label, override, field] of invalid) {
    it(`returns 400 for ${label}`, async () => {
      const res = await register({ ...ada, ...override });

      assert.equal(res.status, 400);
      assert.ok(res.body.errors[field]);
      assert.equal(await User.countDocuments(), 0);
    });
  }

  it('returns 400 when there is no body', async () => {
    const res = await request(app).post('/api/auth/register');

    assert.equal(res.status, 400);
    assert.deepEqual(Object.keys(res.body.errors).sort(), ['email', 'name', 'password']);
  });
});

describe('POST /api/auth/login', () => {
  beforeEach(() => register());

  it('signs in with a normalised email', async () => {
    const res = await login({ email: ' Ada@Example.com', password: ada.password });

    assert.equal(res.status, 200);
    assert.equal(res.body.user.email, ada.email);
    assert.match(sessionCookie(res), new RegExp(`^${COOKIE_NAME}=`));
    assertNoSecrets(res);
  });

  it('gives the same 401 for a wrong password and an unknown email', async () => {
    const wrong = await login({ email: ada.email, password: 'wrong-password' });
    const unknown = await login({ email: 'who@example.com', password: ada.password });

    assert.equal(wrong.status, 401);
    assert.equal(unknown.status, 401);
    assert.deepEqual(wrong.body, unknown.body);
    assert.equal(sessionCookie(wrong), '');
  });

  it('does not trim the password', async () => {
    const res = await login({ email: ada.email, password: ` ${ada.password} ` });

    assert.equal(res.status, 401);
  });

  it('returns 400 for missing fields and operator injection', async () => {
    assert.equal((await login({})).status, 400);
    assert.equal((await login({ email: { $gt: '' }, password: 'x' })).status, 400);
  });
});

describe('session cookie', () => {
  it('is httpOnly and SameSite=Lax, and Secure only in production', async () => {
    const dev = sessionCookie(await register());

    assert.match(dev, /HttpOnly/);
    assert.match(dev, /SameSite=Lax/);
    assert.match(dev, /Path=\//);
    assert.match(dev, /Max-Age=3600/);
    assert.doesNotMatch(dev, /Secure/);

    const prodApp = createApp({ auth: { ...auth, secureCookie: true } });
    const prod = await request(prodApp).post('/api/auth/login').send(ada);

    assert.match(sessionCookie(prod), /Secure/);
  });
});

describe('GET /api/auth/me', () => {
  let userId;

  beforeEach(async () => {
    userId = (await register()).body.user.id;
  });

  const sign = (options, secret = auth.jwtSecret) =>
    jwt.sign({}, secret, { subject: userId, expiresIn: 60, ...options });

  it('accepts a valid token', async () => {
    const res = await me(tokenCookie(sign()));

    assert.equal(res.status, 200);
    assert.equal(res.body.user.id, userId);
    assertNoSecrets(res);
  });

  const rejected = [
    ['no cookie', () => undefined],
    ['a malformed token', () => tokenCookie('garbage')],
    ['a tampered token', () => tokenCookie(`${sign().slice(0, -4)}AAAA`)],
    ['an expired token', () => tokenCookie(sign({ expiresIn: -10 }))],
    ['a different secret', () => tokenCookie(sign({}, 'another-secret-that-is-long-enough!!'))],
    ['a different algorithm', () => tokenCookie(sign({ algorithm: 'HS512' }))],
    ['an unsigned token', () => tokenCookie(sign({ algorithm: 'none' }, null))],
    ['an invalid subject', () => tokenCookie(sign({ subject: 'abc' }))],
  ];

  for (const [label, cookie] of rejected) {
    it(`returns 401 for ${label}`, async () => {
      assert.equal((await me(cookie())).status, 401);
    });
  }

  it('returns 401, not 500, for a token whose payload is not JSON', async () => {
    const header = Buffer.from('{"alg":"HS256","typ":"JWT"}').toString('base64url');
    const payload = Buffer.from('notjson').toString('base64url');

    assert.equal((await me(tokenCookie(`${header}.${payload}.x`))).status, 401);
  });

  it('returns 401 once the user is deleted', async () => {
    await User.deleteMany({});

    assert.equal((await me(tokenCookie(sign()))).status, 401);
  });

  it('returns 500, not 401, when the database fails', async (t) => {
    t.mock.method(User, 'findById', async () => {
      throw new Error('db down');
    });
    t.mock.method(console, 'error', () => {});

    const res = await me(tokenCookie(sign()));

    assert.equal(res.status, 500);
    assert.equal(res.body.message, 'Internal server error');
  });
});

describe('POST /api/auth/logout', () => {
  it('clears the cookie so later requests are unauthorised', async () => {
    const agent = request.agent(app);
    await agent.post('/api/auth/register').send(ada).expect(201);
    await agent.get('/api/auth/me').expect(200);

    const res = await agent.post('/api/auth/logout').expect(200);

    assert.match(sessionCookie(res), /Expires=Thu, 01 Jan 1970/);
    await agent.get('/api/auth/me').expect(401);
  });

  it('succeeds without a session', async () => {
    await request(app).post('/api/auth/logout').expect(200);
  });
});
