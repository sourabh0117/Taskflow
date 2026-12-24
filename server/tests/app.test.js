import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../src/app.js';

const app = createApp();

describe('GET /api/health', () => {
  afterEach(() => {
    mongoose.connection.readyState = mongoose.ConnectionStates.disconnected;
  });

  it('returns 503 when the database is disconnected', async () => {
    const res = await request(app).get('/api/health');

    assert.equal(res.status, 503);
    assert.equal(res.body.success, false);
    assert.equal(res.body.database, 'disconnected');
  });

  it('returns 200 when the database is connected', async () => {
    mongoose.connection.readyState = mongoose.ConnectionStates.connected;

    const res = await request(app).get('/api/health');

    assert.equal(res.status, 200);
    assert.equal(res.body.status, 'ok');
    assert.equal(res.body.database, 'connected');
  });
});

describe('error handling', () => {
  it('returns a JSON 404 for unknown routes', async () => {
    const res = await request(app).get('/api/nope');

    assert.equal(res.status, 404);
    assert.equal(res.body.success, false);
  });

  it('returns 400 for malformed JSON', async () => {
    const res = await request(app)
      .post('/api/health')
      .set('Content-Type', 'application/json')
      .send('{"bad":');

    assert.equal(res.status, 400);
    assert.equal(res.body.message, 'Malformed JSON in request body');
  });

  it('returns 413 for an oversized body', async () => {
    const res = await request(app)
      .post('/api/health')
      .send({ data: 'x'.repeat(200_000) });

    assert.equal(res.status, 413);
  });
});

describe('security headers', () => {
  it('sets helmet headers and hides X-Powered-By', async () => {
    const res = await request(app).get('/api/health');

    assert.equal(res.headers['x-content-type-options'], 'nosniff');
    assert.equal(res.headers['x-powered-by'], undefined);
  });
});
