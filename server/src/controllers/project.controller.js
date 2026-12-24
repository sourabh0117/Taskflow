import { Project } from '../models/project.model.js';
import { Task } from '../models/task.model.js';
import { HttpError } from '../utils/http-error.js';
import { escapeRegex } from '../utils/regex.js';
import { countTasksByProject } from '../utils/task-counts.js';

// _id breaks ties so the order is stable.
const SORTS = {
  newest: { createdAt: -1, _id: -1 },
  oldest: { createdAt: 1, _id: 1 },
  name: { name: 1, _id: 1 },
  dueDate: { dueDate: 1, _id: 1 },
};

// Every query is scoped by owner. Someone else's project is indistinguishable from a missing one.
const ownedBy = (req) => ({ _id: req.params.id, owner: req.user._id });
const notFound = () => new HttpError(404, 'Project not found');

function findProjects(filter, sort) {
  if (sort === 'dueDate') {
    // MongoDB puts null first when ascending; undated projects belong at the end.
    return Promise.all([
      Project.find({ ...filter, dueDate: { $ne: null } }).sort(SORTS.dueDate),
      Project.find({ ...filter, dueDate: null }).sort(SORTS.newest),
    ]).then(([dated, undated]) => [...dated, ...undated]);
  }

  const query = Project.find(filter).sort(SORTS[sort]);
  // Case-insensitive alphabetical order.
  return sort === 'name' ? query.collation({ locale: 'en', strength: 2 }) : query;
}

/** Adds `tasks: { total, done }` for progress display. */
async function withTaskCounts(projects, owner) {
  const counts = await countTasksByProject(owner, projects.map((p) => p._id));
  return projects.map((p) => ({
    ...p.toJSON(),
    tasks: counts.get(p.id) ?? { total: 0, done: 0 },
  }));
}

export async function listProjects(req, res) {
  const { search, status, sort } = res.locals.query;

  const filter = { owner: req.user._id };
  if (status) filter.status = status;
  if (search) filter.name = { $regex: escapeRegex(search), $options: 'i' };

  const projects = await findProjects(filter, sort);
  res.json({ success: true, projects: await withTaskCounts(projects, req.user._id) });
}

export async function createProject(req, res) {
  // owner comes last, and only ever from the authenticated user.
  const project = await Project.create({ ...req.body, owner: req.user._id });
  res.status(201).json({ success: true, project });
}

export async function getProject(req, res) {
  const project = await Project.findOne(ownedBy(req));
  if (!project) throw notFound();
  const [withCounts] = await withTaskCounts([project], req.user._id);
  res.json({ success: true, project: withCounts });
}

export async function updateProject(req, res) {
  const project = await Project.findOneAndUpdate(
    ownedBy(req),
    { $set: req.body },
    { returnDocument: 'after', runValidators: true },
  );
  if (!project) throw notFound();
  res.json({ success: true, project });
}

export async function deleteProject(req, res) {
  const project = await Project.findOne(ownedBy(req));
  if (!project) throw notFound();

  // Tasks go first: if this fails part-way, the project remains and delete can be retried.
  // (Not a transaction.)
  await Task.deleteMany({ owner: req.user._id, project: project._id });
  await project.deleteOne();
  res.json({ success: true });
}
