import { Project, PROJECT_STATUSES } from '../models/project.model.js';
import { Task, TASK_PRIORITIES, TASK_STATUSES } from '../models/task.model.js';
import { overdueConditions, startOfDay } from '../utils/dates.js';

const LIST_SIZE = 5;

const groupBy = (field) => [{ $group: { _id: `$${field}`, count: { $sum: 1 } } }];

/** Every key is present, with 0 where there is nothing. */
function toCounts(keys, rows) {
  const found = new Map(rows.map((row) => [row._id, row.count]));
  return Object.fromEntries(keys.map((key) => [key, found.get(key) ?? 0]));
}

const sum = (counts) => Object.values(counts).reduce((total, n) => total + n, 0);

export async function getStats(req, res) {
  const { today } = res.locals.query;
  const owner = req.user._id; // every query below is scoped by this

  const [projectRows, [taskRows], overdue, upcoming, recent] = await Promise.all([
    Project.aggregate([{ $match: { owner } }, ...groupBy('status')]),
    Task.aggregate([
      { $match: { owner } },
      { $facet: { status: groupBy('status'), priority: groupBy('priority') } },
    ]),
    Task.countDocuments({ owner, $and: overdueConditions(today) }),
    Task.find({ owner, status: { $ne: 'done' }, dueDate: { $gte: startOfDay(today) } })
      .sort({ dueDate: 1, createdAt: 1, _id: 1 })
      .limit(LIST_SIZE)
      .populate('project', 'name'),
    Task.find({ owner })
      .sort({ createdAt: -1, _id: -1 })
      .limit(LIST_SIZE)
      .populate('project', 'name'),
  ]);

  const projects = toCounts(PROJECT_STATUSES, projectRows);
  const byStatus = toCounts(TASK_STATUSES, taskRows.status);
  const totalTasks = sum(byStatus);

  res.json({
    success: true,
    stats: {
      projects: { total: sum(projects), byStatus: projects },
      tasks: {
        total: totalTasks,
        byStatus,
        byPriority: toCounts(TASK_PRIORITIES, taskRows.priority),
        overdue,
        // Rounded down, so 100% means everything is done.
        completionRate: totalTasks ? Math.floor((byStatus.done / totalTasks) * 100) : 0,
      },
      upcoming,
      recent,
    },
  });
}
