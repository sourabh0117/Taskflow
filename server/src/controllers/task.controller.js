import { Project } from '../models/project.model.js';
import { Task, TASK_PRIORITIES } from '../models/task.model.js';
import { HttpError } from '../utils/http-error.js';
import { escapeRegex } from '../utils/regex.js';

const ownedBy = (req) => ({ _id: req.params.id, owner: req.user._id });
const notFound = () => new HttpError(404, 'Task not found');
const withProject = (task) => task.populate('project', 'name');

/** A task may only be attached to a project the requester owns. */
async function assertOwnProject(projectId, req) {
  const exists = await Project.exists({ _id: projectId, owner: req.user._id });
  if (!exists) throw new HttpError(404, 'Project not found');
}

// Applied after a newest-first query. Array sort is stable, so ties stay newest first.
const COMPARATORS = {
  // Undated tasks go last.
  dueDate: (a, b) => (a.dueDate?.getTime() ?? Infinity) - (b.dueDate?.getTime() ?? Infinity) || 0,
  // By rank, not alphabetically.
  priority: (a, b) => TASK_PRIORITIES.indexOf(b.priority) - TASK_PRIORITIES.indexOf(a.priority),
};

export async function listTasks(req, res) {
  const { project, status, priority, overdue, today, search, sort } = res.locals.query;

  const filter = { owner: req.user._id };
  if (project) filter.project = project;
  if (priority) filter.priority = priority;
  if (search) filter.title = { $regex: escapeRegex(search), $options: 'i' };

  // $and, because both filters can constrain status.
  const conditions = [];
  if (status) conditions.push({ status });
  if (overdue === 'true') {
    const day = today ?? new Date().toISOString().slice(0, 10);
    // Due before today and unfinished. $lt never matches a null dueDate.
    conditions.push({ status: { $ne: 'done' } }, { dueDate: { $lt: new Date(day) } });
  }
  if (conditions.length) filter.$and = conditions;

  const tasks = await Task.find(filter)
    .sort({ createdAt: -1, _id: -1 })
    .populate('project', 'name');
  if (COMPARATORS[sort]) tasks.sort(COMPARATORS[sort]);

  res.json({ success: true, tasks });
}

export async function createTask(req, res) {
  await assertOwnProject(req.body.project, req);
  const task = await Task.create({ ...req.body, owner: req.user._id });
  res.status(201).json({ success: true, task: await withProject(task) });
}

export async function getTask(req, res) {
  const task = await Task.findOne(ownedBy(req)).populate('project', 'name');
  if (!task) throw notFound();
  res.json({ success: true, task });
}

export async function updateTask(req, res) {
  const task = await Task.findOne(ownedBy(req));
  if (!task) throw notFound();
  if (req.body.project) await assertOwnProject(req.body.project, req);

  task.set(req.body);
  await task.save(); // runs validators and the completedAt hook

  res.json({ success: true, task: await withProject(task) });
}

export async function deleteTask(req, res) {
  const task = await Task.findOneAndDelete(ownedBy(req));
  if (!task) throw notFound();
  res.json({ success: true });
}
