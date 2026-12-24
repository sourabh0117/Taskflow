import { Task } from '../models/task.model.js';

/** Total and finished tasks per project, in one query. Returns Map<projectId, {total, done}>. */
export async function countTasksByProject(owner, projectIds) {
  const rows = await Task.aggregate([
    { $match: { owner, project: { $in: projectIds } } },
    {
      $group: {
        _id: '$project',
        total: { $sum: 1 },
        done: { $sum: { $cond: [{ $eq: ['$status', 'done'] }, 1, 0] } },
      },
    },
  ]);

  return new Map(rows.map(({ _id, total, done }) => [String(_id), { total, done }]));
}
