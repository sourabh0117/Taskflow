import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { Project } from '../src/models/project.model.js';
import { User } from '../src/models/user.model.js';

// Dates must not shift for a user (or server) ahead of UTC.
process.env.TZ = 'Asia/Kolkata';

const app = createApp({
  auth: {
    jwtSecret: 'test-only-secret-that-is-long-enough!',
    ttlSeconds: 3600,
    secureCookie: false,
  },
});

let mongo;
let ada;
let bob;

async function signUp(email) {
  const agent = request.agent(app);
  const res = await agent
    .post('/api/auth/register')
    .send({ name: 'Test User', email, password: 'correct-horse' })
    .expect(201);
  return { agent, id: res.body.user.id };
}

before(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri('taskflow-test'));
  await Promise.all([User.init(), Project.init()]);
  await User.deleteMany({});
  ada = await signUp('ada@example.com');
  bob = await signUp('bob@example.com');
});

after(async () => {
  await mongoose.disconnect();
  await mongo?.stop();
});

beforeEach(() => Project.deleteMany({}));

const create = async (body = {}, user = ada) => {
  const res = await user.agent.post('/api/projects').send({ name: 'Website', ...body });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  return res.body.project;
};
const names = async (query = '') => {
  const res = await ada.agent.get(`/api/projects${query}`).expect(200);
  return res.body.projects.map((p) => p.name);
};
const stored = (id) => Project.findById(id).lean();

describe('project CRUD', () => {
  it('creates a project with defaults, owned by the signed-in user', async () => {
    const project = await create();

    assert.equal(project.status, 'active');
    assert.equal(project.description, '');
    assert.equal(project.dueDate, null);
    assert.ok(project.createdAt && project.updatedAt);
    assert.equal(project.owner, undefined);
    assert.equal(String((await stored(project.id)).owner), ada.id);
  });

  it('reads, updates and deletes a project', async () => {
    const { id } = await create();

    await ada.agent.get(`/api/projects/${id}`).expect(200);

    const res = await ada.agent.patch(`/api/projects/${id}`).send({ name: ' Renamed ' }).expect(200);
    assert.equal(res.body.project.name, 'Renamed');

    const deleted = await ada.agent.delete(`/api/projects/${id}`).expect(200);
    assert.deepEqual(deleted.body, { success: true });
    await ada.agent.get(`/api/projects/${id}`).expect(404);
    await ada.agent.delete(`/api/projects/${id}`).expect(404);
  });

  it('does not reset other fields on a partial update', async () => {
    const { id } = await create({ status: 'completed', description: 'Keep', dueDate: '2027-03-01' });

    const res = await ada.agent.patch(`/api/projects/${id}`).send({ name: 'New' }).expect(200);

    assert.equal(res.body.project.status, 'completed');
    assert.equal(res.body.project.description, 'Keep');
    assert.equal(res.body.project.dueDate, '2027-03-01');
  });

  for (const empty of ['', null]) {
    it(`clears dueDate and description with ${JSON.stringify(empty)}`, async () => {
      const { id } = await create({ description: 'Text', dueDate: '2027-03-01' });

      const res = await ada.agent
        .patch(`/api/projects/${id}`)
        .send({ description: empty, dueDate: empty })
        .expect(200);

      assert.equal(res.body.project.description, '');
      assert.equal(res.body.project.dueDate, null);
      assert.equal((await stored(id)).dueDate, null);
    });
  }

  it('keeps the same calendar day in the India timezone', async () => {
    assert.equal(new Date('2027-01-01T00:00:00Z').getTimezoneOffset(), -330);

    for (const day of ['2027-01-01', '2027-12-31', '2028-02-29']) {
      const { id, dueDate } = await create({ dueDate: day });
      const res = await ada.agent.get(`/api/projects/${id}`).expect(200);

      assert.equal(dueDate, day);
      assert.equal(res.body.project.dueDate, day);
      assert.equal((await stored(id)).dueDate.toISOString(), `${day}T00:00:00.000Z`);
    }
  });
});

describe('owner cannot be set by the client', () => {
  it('ignores owner on POST', async () => {
    const { id } = await create({ owner: bob.id });

    assert.equal(String((await stored(id)).owner), ada.id);
    assert.equal((await bob.agent.get('/api/projects').expect(200)).body.projects.length, 0);
  });

  it('ignores owner on PATCH', async () => {
    const { id } = await create();

    await ada.agent.patch(`/api/projects/${id}`).send({ name: 'Mine', owner: bob.id }).expect(200);
    // With nothing else to change, the request is empty once owner is stripped.
    await ada.agent.patch(`/api/projects/${id}`).send({ owner: bob.id }).expect(400);

    assert.equal(String((await stored(id)).owner), ada.id);
  });
});

describe('isolation between users', () => {
  it('hides one user from another on every route', async () => {
    const { id } = await create({ name: 'Secret' });

    const list = await bob.agent.get('/api/projects?search=Secret').expect(200);
    assert.deepEqual(list.body.projects, []);

    await bob.agent.get(`/api/projects/${id}`).expect(404);
    await bob.agent.patch(`/api/projects/${id}`).send({ name: 'Hacked' }).expect(404);
    await bob.agent.delete(`/api/projects/${id}`).expect(404);

    assert.equal((await stored(id)).name, 'Secret');
  });
});

describe('authentication', () => {
  const id = '000000000000000000000000';
  const routes = [
    ['get', '/api/projects'],
    ['post', '/api/projects'],
    ['get', `/api/projects/${id}`],
    ['patch', `/api/projects/${id}`],
    ['delete', `/api/projects/${id}`],
  ];

  for (const [method, path] of routes) {
    it(`requires a session for ${method.toUpperCase()} ${path}`, async () => {
      await request(app)[method](path).expect(401);
    });
  }
});

describe('validation', () => {
  const invalid = [
    ['a missing name', { name: undefined }, 'name'],
    ['a blank name', { name: '   ' }, 'name'],
    ['a long name', { name: 'x'.repeat(101) }, 'name'],
    ['a long description', { description: 'x'.repeat(1001) }, 'description'],
    ['an unknown status', { status: 'done' }, 'status'],
    ['an impossible date', { dueDate: '2027-02-30' }, 'dueDate'],
    ['a date with a time', { dueDate: '2027-01-01T10:00:00Z' }, 'dueDate'],
    ['a number as a date', { dueDate: 0 }, 'dueDate'],
  ];

  for (const [label, override, field] of invalid) {
    it(`rejects ${label} on create and update`, async () => {
      const post = await ada.agent.post('/api/projects').send({ name: 'Ok', ...override });
      // A PATCH without a name is valid, so only send the bad field.
      const { id } = await create();
      const bad = { [field]: override[field] === undefined ? null : override[field] };
      const patch = await ada.agent.patch(`/api/projects/${id}`).send(bad);

      for (const res of [post, patch]) {
        assert.equal(res.status, 400);
        assert.ok(res.body.errors[field]);
      }
    });
  }

  it('rejects an empty update', async () => {
    const { id } = await create();

    await ada.agent.patch(`/api/projects/${id}`).send({}).expect(400);
    await ada.agent.patch(`/api/projects/${id}`).expect(400);
  });

  for (const method of ['get', 'patch', 'delete']) {
    it(`returns 400 for an invalid ID on ${method.toUpperCase()}`, async () => {
      const res = await ada.agent[method]('/api/projects/not-an-id').send({ name: 'x' });

      assert.equal(res.status, 400);
      assert.equal(res.body.errors.id, 'Invalid project ID');
    });
  }

  it('rejects bad list parameters', async () => {
    for (const query of ['status=done', 'sort=owner', 'search=a&search=b', `search=${'x'.repeat(101)}`]) {
      await ada.agent.get(`/api/projects?${query}`).expect(400);
    }
  });

  it('rejects a null byte in search', async () => {
    await ada.agent.get('/api/projects?search=a%00b').expect(400);
  });
});

describe('search, filter and sort', () => {
  beforeEach(async () => {
    await create({ name: 'beta (v2)', status: 'planned', dueDate: '2027-05-01' });
    await create({ name: 'Alpha', status: 'active' });
    await create({ name: 'gamma.*', status: 'completed', dueDate: '2027-01-01' });
  });

  const search = (text) => names(`?search=${encodeURIComponent(text)}`);

  it('matches part of the name, ignoring case', async () => {
    assert.deepEqual(await search('ALPH'), ['Alpha']);
  });

  it('treats regex characters as plain text', async () => {
    assert.deepEqual(await search('('), ['beta (v2)']);
    assert.deepEqual(await search('.*'), ['gamma.*']);
    for (const text of ['[', '\\', '^Alpha', 'a|b', 'a+']) {
      assert.deepEqual(await search(text), [], text);
    }
  });

  it('filters by status, combined with search', async () => {
    assert.deepEqual(await names('?status=planned'), ['beta (v2)']);
    assert.deepEqual(await names('?status=planned&search=alpha'), []);
  });

  it('sorts newest first by default, and oldest', async () => {
    assert.deepEqual(await names(), ['gamma.*', 'Alpha', 'beta (v2)']);
    assert.deepEqual(await names('?sort=oldest'), ['beta (v2)', 'Alpha', 'gamma.*']);
  });

  it('sorts by name ignoring case', async () => {
    assert.deepEqual(await names('?sort=name'), ['Alpha', 'beta (v2)', 'gamma.*']);
  });

  it('sorts by due date with undated projects last', async () => {
    assert.deepEqual(await names('?sort=dueDate'), ['gamma.*', 'beta (v2)', 'Alpha']);
  });
});
