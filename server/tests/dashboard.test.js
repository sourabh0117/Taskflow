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
const TODAY = '2027-03-10';

let mongo;
let ada;
let bob;

async function signUp(email) {
  const agent = request.agent(app);
  await agent
    .post('/api/auth/register')
    .send({ name: 'Test User', email, password: 'correct-horse' })
    .expect(201);
  return agent;
}

const project = async (agent, body) =>
  (await agent.post('/api/projects').send({ name: 'P', ...body }).expect(201)).body.project.id;
const task = async (agent, body) =>
  (await agent.post('/api/tasks').send({ title: 'T', ...body }).expect(201)).body.task;
const stats = async (agent, today = TODAY) =>
  (await agent.get(`/api/dashboard/stats?today=${today}`).expect(200)).body.stats;
const titles = (list) => list.map((t) => t.title);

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

beforeEach(() => Promise.all([Project.deleteMany({}), Task.deleteMany({})]));

describe('GET /api/dashboard/stats', () => {
  it('returns zeros for an empty account', async () => {
    assert.deepEqual(await stats(ada), {
      projects: { total: 0, byStatus: { planned: 0, active: 0, completed: 0 } },
      tasks: {
        total: 0,
        byStatus: { todo: 0, 'in-progress': 0, done: 0 },
        byPriority: { low: 0, medium: 0, high: 0 },
        overdue: 0,
        completionRate: 0,
      },
      upcoming: [],
      recent: [],
    });
  });

  it('counts accurately', async () => {
    const id = await project(ada, { status: 'active' });
    await project(ada, { status: 'planned' });
    await project(ada, { status: 'planned' });
    const make = (title, extra) => task(ada, { project: id, title, ...extra });
    await make('late', { dueDate: '2027-03-09', priority: 'high' });
    await make('today', { dueDate: TODAY, status: 'in-progress' });
    await make('next week', { dueDate: '2027-03-17' });
    await make('done late', { dueDate: '2027-03-01', status: 'done', priority: 'low' });
    await make('done future', { dueDate: '2027-04-01', status: 'done' });
    await make('no date', { priority: 'high' });

    const result = await stats(ada);

    assert.deepEqual(result.projects, {
      total: 3,
      byStatus: { planned: 2, active: 1, completed: 0 },
    });
    assert.deepEqual(result.tasks, {
      total: 6,
      byStatus: { todo: 3, 'in-progress': 1, done: 2 },
      byPriority: { low: 1, medium: 3, high: 2 },
      overdue: 1,
      completionRate: 33,
    });
    assert.deepEqual(titles(result.upcoming), ['today', 'next week']);
    assert.deepEqual(titles(result.recent), ['no date', 'done future', 'done late', 'next week', 'today']);
    assert.equal(result.upcoming[0].project.name, 'P');
  });

  it('limits upcoming to the five earliest', async () => {
    const id = await project(ada);
    for (const day of [16, 12, 15, 11, 14, 13]) {
      await task(ada, { project: id, title: String(day), dueDate: `2027-03-${day}` });
    }

    assert.deepEqual(titles((await stats(ada)).upcoming), ['11', '12', '13', '14', '15']);
  });

  it('agrees with the tasks API on what is overdue for a given day', async () => {
    const id = await project(ada);
    for (const dueDate of ['2027-03-08', '2027-03-09', TODAY, '2027-03-11']) {
      await task(ada, { project: id, dueDate });
    }

    for (const [day, expected] of [['2027-03-09', 1], [TODAY, 2], ['2027-03-12', 4]]) {
      const list = await ada.get(`/api/tasks?overdue=true&today=${day}`).expect(200);
      assert.equal((await stats(ada, day)).tasks.overdue, expected);
      assert.equal(list.body.tasks.length, expected);
    }
  });

  it('shows 100% only when every task is done', async () => {
    const id = await project(ada);
    await task(ada, { project: id, status: 'done' });
    assert.equal((await stats(ada)).tasks.completionRate, 100);
    await task(ada, { project: id });
    assert.equal((await stats(ada)).tasks.completionRate, 50);

    // 199 of 200 is 99.5%, which must not round up to 100.
    const { owner } = await Project.findById(id).lean();
    const done = { owner, project: id, title: 'bulk', status: 'done' };
    await Task.insertMany(Array.from({ length: 198 }, () => done));
    const { tasks } = await stats(ada);
    assert.deepEqual([tasks.total, tasks.byStatus.done], [200, 199]);
    assert.equal(tasks.completionRate, 99);
  });

  it('includes only the signed-in user’s data', async () => {
    const id = await project(bob);
    await task(bob, { project: id, dueDate: '2027-03-01' });
    await task(bob, { project: id, dueDate: '2027-03-20' });

    const result = await stats(ada);

    assert.equal(result.projects.total, 0);
    assert.equal(result.tasks.total, 0);
    assert.equal(result.tasks.overdue, 0);
    assert.deepEqual([result.upcoming, result.recent], [[], []]);
    assert.equal((await stats(bob)).tasks.total, 2);
  });

  it('requires a session and a valid date', async () => {
    await request(app).get('/api/dashboard/stats').expect(401);
    await ada.get('/api/dashboard/stats?today=tomorrow').expect(400);
    await ada.get('/api/dashboard/stats').expect(200);
  });
});

describe('project task counts', () => {
  it('are returned on list and detail, per owner', async () => {
    const id = await project(ada, { name: 'A' });
    const empty = await project(ada, { name: 'B' });
    await task(ada, { project: id, status: 'done' });
    await task(ada, { project: id });

    const list = (await ada.get('/api/projects?sort=name').expect(200)).body.projects;

    assert.deepEqual(list.map((p) => p.tasks), [{ total: 2, done: 1 }, { total: 0, done: 0 }]);
    const one = (await ada.get(`/api/projects/${id}`).expect(200)).body.project;
    assert.deepEqual(one.tasks, { total: 2, done: 1 });
    assert.ok(empty);
    assert.deepEqual((await bob.get('/api/projects').expect(200)).body.projects, []);
  });
});
