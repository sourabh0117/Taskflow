import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildTaskQuery,
  DEFAULT_TASK_FILTERS,
  isOverdue,
  localToday,
  toTaskForm,
} from '../src/tasks/task.js';

process.env.TZ = 'Asia/Kolkata';

describe('localToday', () => {
  it('gives the Indian date while UTC is still on the previous day', () => {
    const justAfterMidnightIST = new Date('2027-03-09T19:00:00Z');

    assert.equal(justAfterMidnightIST.toISOString().slice(0, 10), '2027-03-09');
    assert.equal(localToday(justAfterMidnightIST), '2027-03-10');
  });
});

describe('isOverdue', () => {
  const today = '2027-03-10';

  it('is true only for unfinished tasks due before today', () => {
    assert.equal(isOverdue({ dueDate: '2027-03-09', status: 'todo' }, today), true);
    assert.equal(isOverdue({ dueDate: '2027-03-10', status: 'todo' }, today), false);
    assert.equal(isOverdue({ dueDate: '2027-03-11', status: 'todo' }, today), false);
    assert.equal(isOverdue({ dueDate: '2027-03-09', status: 'done' }, today), false);
    assert.equal(isOverdue({ dueDate: null, status: 'todo' }, today), false);
  });
});

describe('buildTaskQuery', () => {
  it('omits defaults', () => {
    assert.equal(buildTaskQuery(DEFAULT_TASK_FILTERS, '2027-03-10'), '');
  });

  it('sends the local date with the overdue filter', () => {
    const filters = { ...DEFAULT_TASK_FILTERS, overdue: true, search: ' a&b ', sort: 'priority' };
    const params = new URLSearchParams(buildTaskQuery(filters, '2027-03-10'));

    assert.equal(params.get('overdue'), 'true');
    assert.equal(params.get('today'), '2027-03-10');
    assert.equal(params.get('search'), 'a&b');
    assert.equal(params.get('sort'), 'priority');
  });
});

describe('toTaskForm', () => {
  it('maps the API shape to form values', () => {
    const form = toTaskForm({
      project: { id: 'p1', name: 'P' },
      title: 't',
      description: '',
      status: 'done',
      priority: 'low',
      dueDate: null,
    });

    assert.equal(form.project, 'p1');
    assert.equal(form.dueDate, '');
  });
});
