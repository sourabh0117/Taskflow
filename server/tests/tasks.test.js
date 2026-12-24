import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { Project } from '../src/models/project.model.js';
import { Task } from '../src/models/task.model.js';
import { User } from '../src/models/user.model.js';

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
let adaProject;
let bobProject;

async function signUp(email) {
  const agent = request.agent(app);
  const res = await agent
    .post('/api/auth/register')
    .send({ name: 'Test User', email, password: 'correct-horse' })
    .expect(201);
  return { agent, id: res.body.user.id };
}

const createProject = async (user, name) =>
  (await user.agent.post('/api/projects').send({ name }).expect(201)).body.project.id;

before(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri('taskflow-test'));
  await Promise.all([User.init(), Project.init(), Task.init()]);
  ada = await signUp('ada@example.com');
  bob = await signUp('bob@example.com');
});

after(async () => {
  await mongoose.disconnect();
  await mongo?.stop();
});

beforeEach(async () => {
  await Promise.all([Project.deleteMany({}), Task.deleteMany({})]);
  adaProject = await createProject(ada, 'Ada project');
  bobProject = await createProject(bob, 'Bob project');
});

const create = async (body = {}, user = ada) => {
  const project = user === ada ? adaProject : bobProject;
  const res = await user.agent.post('/api/tasks').send({ project, title: 'Task', ...body });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  return res.body.task;
};
const patch = (id, body, user = ada) => user.agent.patch(`/api/tasks/${id}`).send(body);
const titles = async (query = '', user = ada) =>
  (await user.agent.get(`/api/tasks${query}`).expect(200)).body.tasks.map((t) => t.title);
const stored = (id) => Task.findById(id).lean();

describe('task CRUD', () => {
  it('creates with defaults, owned by the signed-in user', async () => {
    const task = await create();

    assert.equal(task.status, 'todo');
    assert.equal(task.priority, 'medium');
    assert.equal(task.description, '');
    assert.equal(task.dueDate, null);
    assert.equal(task.completedAt, null);
    assert.deepEqual(task.project, { id: adaProject, name: 'Ada project' });
    assert.equal(task.owner, undefined);
    assert.equal(String((await stored(task.id)).owner), ada.id);
  });

  it('reads, updates and deletes', async () => {
    const { id } = await create();

    await ada.agent.get(`/api/tasks/${id}`).expect(200);
    const res = await patch(id, { title: ' Renamed ' }).expect(200);
    assert.equal(res.body.task.title, 'Renamed');
    assert.equal(res.body.task.project.name, 'Ada project');

    await ada.agent.delete(`/api/tasks/${id}`).expect(200);
    await ada.agent.get(`/api/tasks/${id}`).expect(404);
    await ada.agent.delete(`/api/tasks/${id}`).expect(404);
  });

  it('changes only the fields sent', async () => {
    const before = await create({
      status: 'done',
      priority: 'high',
      description: 'Keep',
      dueDate: '2027-01-01',
    });

    const { task } = (await patch(before.id, { title: 'New' }).expect(200)).body;

    for (const key of ['status', 'priority', 'description', 'dueDate', 'completedAt']) {
      assert.equal(task[key], before[key], key);
    }
  });

  it('clears dueDate and description', async () => {
    const { id } = await create({ description: 'Text', dueDate: '2027-01-01' });

    const { task } = (await patch(id, { description: '', dueDate: null }).expect(200)).body;

    assert.equal(task.description, '');
    assert.equal(task.dueDate, null);
  });

  it('moves a task between own projects', async () => {
    const other = await createProject(ada, 'Second');
    const { id } = await create();

    const { task } = (await patch(id, { project: other }).expect(200)).body;

    assert.deepEqual(task.project, { id: other, name: 'Second' });
  });
});

describe('completedAt', () => {
  it('is set on done, kept while done, and cleared on leaving done', async () => {
    const { id } = await create();

    const first = (await patch(id, { status: 'done' }).expect(200)).body.task.completedAt;
    assert.ok(Date.now() - Date.parse(first) < 5000);

    const again = (await patch(id, { status: 'done', title: 'x' }).expect(200)).body.task;
    assert.equal(again.completedAt, first);

    const reopened = (await patch(id, { status: 'in-progress' }).expect(200)).body.task;
    assert.equal(reopened.completedAt, null);
  });

  it('is set when a task is created as done', async () => {
    assert.ok((await create({ status: 'done' })).completedAt);
  });

  it('cannot be set by the client', async () => {
    const forged = '2000-01-01T00:00:00.000Z';
    const task = await create({ completedAt: forged });
    assert.equal(task.completedAt, null);

    await patch(task.id, { title: 'x', completedAt: forged }).expect(200);
    await patch(task.id, { completedAt: forged }).expect(400);
    assert.equal((await stored(task.id)).completedAt, null);

    const done = (await patch(task.id, { status: 'done', completedAt: forged })).body.task;
    assert.notEqual(done.completedAt, forged);
  });
});

describe('ownership', () => {
  it('ignores owner on POST and PATCH', async () => {
    const { id } = await create({ owner: bob.id });
    await patch(id, { title: 'x', owner: bob.id }).expect(200);
    await patch(id, { owner: bob.id }).expect(400);

    assert.equal(String((await stored(id)).owner), ada.id);
  });

  it('returns 404 when creating in another or a missing project', async () => {
    for (const project of [bobProject, '000000000000000000000000']) {
      const res = await ada.agent.post('/api/tasks').send({ project, title: 'x' });
      assert.equal(res.status, 404);
      assert.equal(res.body.message, 'Project not found');
    }
    assert.equal(await Task.countDocuments(), 0);
  });

  it('returns 404 when moving a task to another user’s project', async () => {
    const { id } = await create();

    await patch(id, { project: bobProject, title: 'Moved' }).expect(404);

    const task = await stored(id);
    assert.equal(String(task.project), adaProject);
    assert.equal(task.title, 'Task');
  });

  it('isolates users on every route', async () => {
    const { id } = await create({ title: 'Secret' });

    assert.deepEqual(await titles('', bob), []);
    assert.deepEqual(await titles(`?project=${adaProject}`, bob), []);
    assert.deepEqual(await titles('?search=Secret', bob), []);
    await bob.agent.get(`/api/tasks/${id}`).expect(404);
    await patch(id, { title: 'Hacked' }, bob).expect(404);
    await patch(id, { project: bobProject }, bob).expect(404);
    await bob.agent.delete(`/api/tasks/${id}`).expect(404);

    assert.equal((await stored(id)).title, 'Secret');
  });

  it('requires a session on every route', async () => {
    const path = '/api/tasks/000000000000000000000000';
    await request(app).get('/api/tasks').expect(401);
    await request(app).post('/api/tasks').expect(401);
    await request(app).get(path).expect(401);
    await request(app).patch(path).expect(401);
    await request(app).delete(path).expect(401);
  });
});

describe('cascade delete', () => {
  it('removes only the deleted project’s tasks', async () => {
    const keepProject = await createProject(ada, 'Keep');
    await create({ title: 'gone 1' });
    await create({ title: 'gone 2' });
    await create({ title: 'kept', project: keepProject });
    await create({ title: 'bob task' }, bob);

    await ada.agent.delete(`/api/projects/${adaProject}`).expect(200);

    assert.deepEqual(await titles(), ['kept']);
    assert.deepEqual(await titles('', bob), ['bob task']);
  });

  it('removes nothing when another user tries to delete the project', async () => {
    await create();

    await bob.agent.delete(`/api/projects/${adaProject}`).expect(404);

    assert.equal(await Task.countDocuments(), 1);
  });
});

describe('validation', () => {
  const invalid = [
    ['title', ''],
    ['title', 'x'.repeat(151)],
    ['description', 'x'.repeat(1001)],
    ['status', 'completed'],
    ['priority', 'urgent'],
    ['dueDate', '2027-02-30'],
    ['project', 'abc'],
    ['project', null],
  ];

  for (const [field, value] of invalid) {
    it(`rejects ${field}=${JSON.stringify(value)?.slice(0, 20)}`, async () => {
      const { id } = await create();
      const post = await ada.agent
        .post('/api/tasks')
        .send({ project: adaProject, title: 'x', [field]: value });
      const update = await patch(id, { [field]: value });

      for (const res of [post, update]) {
        assert.equal(res.status, 400);
        assert.ok(res.body.errors[field]);
      }
    });
  }

  it('requires a project and a title, and rejects an empty update', async () => {
    const res = await ada.agent.post('/api/tasks').send({}).expect(400);
    assert.deepEqual(Object.keys(res.body.errors).sort(), ['project', 'title']);

    const { id } = await create();
    await patch(id, {}).expect(400);
  });

  it('rejects invalid IDs', async () => {
    await ada.agent.get('/api/tasks/abc').expect(400);
    await patch('abc', { title: 'x' }).expect(400);
    await ada.agent.delete('/api/tasks/abc').expect(400);
  });

  it('rejects bad list parameters', async () => {
    const queries = ['project=abc', 'status=x', 'priority=x', 'overdue=1', 'today=tomorrow', 'sort=name', 'search=a&search=b'];
    for (const query of queries) {
      await ada.agent.get(`/api/tasks?${query}`).expect(400);
    }
  });

  it('rejects a null byte in search', async () => {
    await ada.agent.get('/api/tasks?search=a%00b').expect(400);
  });
});

describe('filters and search', () => {
  const today = '2027-03-10';
  let second;

  beforeEach(async () => {
    second = await createProject(ada, 'Second');
    await create({ title: 'yesterday (a)', dueDate: '2027-03-09', priority: 'high' });
    await create({ title: 'today', dueDate: '2027-03-10', status: 'in-progress' });
    await create({ title: 'tomorrow.*', dueDate: '2027-03-11', project: second });
    await create({ title: 'finished late', dueDate: '2027-03-01', status: 'done' });
    await create({ title: 'no date' });
  });

  const sorted = async (query) => (await titles(query)).sort();

  it('filters by project, status and priority', async () => {
    assert.deepEqual(await titles(`?project=${second}`), ['tomorrow.*']);
    assert.deepEqual(await titles('?status=in-progress'), ['today']);
    assert.deepEqual(await titles('?priority=high'), ['yesterday (a)']);
    assert.deepEqual(await titles(`?project=${second}&priority=high`), []);
  });

  it('treats only unfinished tasks due before today as overdue', async () => {
    assert.deepEqual(await titles(`?overdue=true&today=${today}`), ['yesterday (a)']);
    assert.deepEqual(await titles(`?overdue=true&today=${today}&status=done`), []);
    assert.deepEqual(await titles(`?overdue=true&today=${today}&status=todo`), ['yesterday (a)']);
    assert.deepEqual(await titles('?overdue=true&today=2027-03-12'), ['tomorrow.*', 'today', 'yesterday (a)']);
  });

  it('does not filter when overdue=false', async () => {
    assert.equal((await titles(`?overdue=false&today=${today}`)).length, 5);
  });

  it('searches titles as plain text', async () => {
    assert.deepEqual(await titles('?search=TODAY'), ['today']);
    assert.deepEqual(await titles(`?search=${encodeURIComponent('(')}`), ['yesterday (a)']);
    assert.deepEqual(await titles(`?search=${encodeURIComponent('.*')}`), ['tomorrow.*']);
    assert.deepEqual(await sorted(`?search=${encodeURIComponent('[')}`), []);
  });
});

describe('sorting', () => {
  beforeEach(async () => {
    // Neither insertion order nor alphabetical order matches the priority ranking.
    await create({ title: 'M', priority: 'medium', dueDate: '2027-05-01' });
    await create({ title: 'H1', priority: 'high' });
    await create({ title: 'L', priority: 'low', dueDate: '2027-01-01' });
    await create({ title: 'H2', priority: 'high', dueDate: '2027-03-01' });
  });

  it('defaults to newest first', async () => {
    assert.deepEqual(await titles(), ['H2', 'L', 'H1', 'M']);
  });

  it('ranks priority high, medium, low, newest first within a rank', async () => {
    assert.deepEqual(await titles('?sort=priority'), ['H2', 'H1', 'M', 'L']);
  });

  it('sorts by due date with undated tasks last', async () => {
    assert.deepEqual(await titles('?sort=dueDate'), ['L', 'H2', 'M', 'H1']);
  });
});
