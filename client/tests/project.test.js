import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildListQuery,
  DEFAULT_FILTERS,
  formatDate,
  toForm,
  toPayload,
} from '../src/projects/project.js';

describe('buildListQuery', () => {
  it('omits defaults', () => {
    assert.equal(buildListQuery(DEFAULT_FILTERS), '');
  });

  it('encodes search text and includes filters', () => {
    const query = buildListQuery({ search: ' a&b (c) ', status: 'active', sort: 'name' });
    const params = new URLSearchParams(query);

    assert.equal(params.get('search'), 'a&b (c)');
    assert.equal(params.get('status'), 'active');
    assert.equal(params.get('sort'), 'name');
  });
});

describe('dates', () => {
  it('shows the same day east and west of UTC', () => {
    for (const zone of ['Asia/Kolkata', 'America/Los_Angeles', 'Pacific/Kiritimati']) {
      process.env.TZ = zone;
      assert.equal(formatDate('2027-01-01', 'en-GB'), '1 Jan 2027', zone);
    }
  });

  it('round-trips the form value without changing it', () => {
    const project = { name: 'n', description: '', status: 'active', dueDate: '2027-01-01' };

    assert.equal(toPayload(toForm(project)).dueDate, '2027-01-01');
  });

  it('sends null to clear the date', () => {
    const form = toForm({ name: 'n', description: '', status: 'active', dueDate: null });

    assert.equal(form.dueDate, '');
    assert.equal(toPayload(form).dueDate, null);
  });
});
