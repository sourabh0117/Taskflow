import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseEnv } from '../src/config/env.js';

const MONGODB_URI = 'mongodb://127.0.0.1:27017/taskflow';
const JWT_SECRET = 'test-only-secret-that-is-long-enough!';
const valid = { MONGODB_URI, JWT_SECRET };

describe('parseEnv', () => {
  it('applies defaults', () => {
    const env = parseEnv(valid);

    assert.equal(env.PORT, 5001);
    assert.equal(env.NODE_ENV, 'development');
    assert.equal(env.JWT_EXPIRES_IN_DAYS, 7);
  });

  it('converts PORT to a number', () => {
    assert.equal(parseEnv({ ...valid, PORT: '8080' }).PORT, 8080);
  });

  it('rejects a missing MONGODB_URI', () => {
    assert.throws(() => parseEnv({}), /MONGODB_URI: is required/);
  });

  it('rejects an invalid PORT', () => {
    assert.throws(() => parseEnv({ ...valid, PORT: 'abc' }), /PORT/);
  });

  it('requires a JWT_SECRET of at least 32 characters', () => {
    assert.throws(() => parseEnv({ MONGODB_URI }), /JWT_SECRET: is required/);
    assert.throws(() => parseEnv({ MONGODB_URI, JWT_SECRET: 'short' }), /at least 32/);
  });

  it('rejects the example JWT_SECRET', () => {
    const example = '<generate-a-random-value-of-32-or-more-characters>';

    assert.throws(() => parseEnv({ MONGODB_URI, JWT_SECRET: example }), /placeholder/);
  });

  it('rejects the unedited example URI', () => {
    const uri = 'mongodb+srv://<username>:<password>@<cluster-host>/taskflow';

    assert.throws(() => parseEnv({ MONGODB_URI: uri }), /placeholder/);
  });

  it('does not leak values in error messages', () => {
    assert.throws(
      () => parseEnv({ MONGODB_URI: 'http://user:s3cret@host' }),
      (error) => !error.message.includes('s3cret'),
    );
  });
});
