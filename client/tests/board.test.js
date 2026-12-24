import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { applyMoves, clearEntry, findMovable, groupByStatus } from '../src/tasks/board.js';

const tasks = [
  { id: 'a', status: 'todo' },
  { id: 'b', status: 'done' },
  { id: 'c', status: 'todo' },
];

const ids = (columns) => columns.map((c) => c.tasks.map((t) => t.id));

describe('groupByStatus', () => {
  it('always gives the three columns in order', () => {
    const columns = groupByStatus([]);

    assert.deepEqual(
      columns.map((c) => [c.status, c.label]),
      [
        ['todo', 'To do'],
        ['in-progress', 'In progress'],
        ['done', 'Done'],
      ],
    );
    assert.deepEqual(ids(columns), [[], [], []]);
  });

  it('keeps the order of the tasks within a column', () => {
    assert.deepEqual(ids(groupByStatus(tasks)), [['a', 'c'], [], ['b']]);
  });
});

describe('applyMoves', () => {
  it('shows pending moves without changing the loaded tasks', () => {
    const before = structuredClone(tasks);
    const shown = applyMoves(tasks, { c: 'in-progress' });

    assert.deepEqual(ids(groupByStatus(shown)), [['a'], ['c'], ['b']]);
    assert.deepEqual(tasks, before);
  });

  it('moves back only the failed card while another move is pending', () => {
    const pending = { a: 'done', c: 'in-progress' };
    const rest = clearEntry(pending, 'a');

    assert.deepEqual(ids(groupByStatus(applyMoves(tasks, pending))), [[], ['c'], ['a', 'b']]);
    assert.deepEqual(ids(groupByStatus(applyMoves(tasks, rest))), [['a'], ['c'], ['b']]);
  });

  it('ignores a pending move for a task that is no longer loaded', () => {
    assert.deepEqual(applyMoves(tasks, { gone: 'done' }), tasks);
  });
});

describe('clearEntry', () => {
  it('removes one entry without changing the original', () => {
    const pending = { a: 'done', c: 'in-progress' };

    assert.deepEqual(clearEntry(pending, 'a'), { c: 'in-progress' });
    assert.deepEqual(clearEntry(pending, 'gone'), pending);
    assert.deepEqual(pending, { a: 'done', c: 'in-progress' });
  });
});

describe('findMovable', () => {
  it('gives the task for a move to another column', () => {
    assert.equal(findMovable(tasks, 'a', 'done'), tasks[0]);
  });

  it('rejects a drop on the same column', () => {
    assert.equal(findMovable(tasks, 'a', 'todo'), undefined);
  });

  it('rejects dropped text that is not a task, and unknown statuses', () => {
    assert.equal(findMovable(tasks, 'https://example.com', 'done'), undefined);
    assert.equal(findMovable(tasks, '', 'done'), undefined);
    assert.equal(findMovable(tasks, 'a', 'archived'), undefined);
  });
});
