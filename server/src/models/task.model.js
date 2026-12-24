import mongoose from 'mongoose';

export const TASK_STATUSES = ['todo', 'in-progress', 'done'];
export const TASK_PRIORITIES = ['low', 'medium', 'high']; // lowest first

const { ObjectId } = mongoose.Schema.Types;

const taskSchema = new mongoose.Schema(
  {
    owner: { type: ObjectId, ref: 'User', required: true },
    project: { type: ObjectId, ref: 'Project', required: true },
    title: { type: String, required: true, trim: true, maxlength: 150 },
    description: { type: String, trim: true, maxlength: 1000, default: '' },
    status: { type: String, enum: TASK_STATUSES, default: 'todo' },
    priority: { type: String, enum: TASK_PRIORITIES, default: 'medium' },
    // A calendar date, stored as midnight UTC.
    dueDate: { type: Date, default: null },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

// Every query starts with owner.
taskSchema.index({ owner: 1, createdAt: -1 });
taskSchema.index({ owner: 1, project: 1 });
taskSchema.index({ owner: 1, dueDate: 1 });

// The server alone maintains completedAt. Writes must use save() for this to run.
taskSchema.pre('save', async function () {
  if (this.isModified('status')) {
    this.completedAt = this.status === 'done' ? new Date() : null;
  }
});

// `project` is populated with its name; build the object so nothing else leaks in.
function projectSummary(project) {
  if (!project) return null;
  if (!project.name) return { id: String(project) };
  return { id: project._id.toString(), name: project.name };
}

taskSchema.set('toJSON', {
  transform: (doc) => ({
    id: doc._id.toString(),
    project: projectSummary(doc.project),
    title: doc.title,
    description: doc.description,
    status: doc.status,
    priority: doc.priority,
    dueDate: doc.dueDate ? doc.dueDate.toISOString().slice(0, 10) : null,
    completedAt: doc.completedAt,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  }),
});

export const Task = mongoose.model('Task', taskSchema);
