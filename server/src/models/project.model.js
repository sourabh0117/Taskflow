import mongoose from 'mongoose';

export const PROJECT_STATUSES = ['planned', 'active', 'completed'];

const projectSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    description: { type: String, trim: true, maxlength: 1000, default: '' },
    status: { type: String, enum: PROJECT_STATUSES, default: 'active' },
    // A calendar date, stored as midnight UTC. It has no meaningful time of day.
    dueDate: { type: Date, default: null },
  },
  { timestamps: true },
);

// Allow-list what may leave the server. `owner` is always the requester, so it is omitted.
projectSchema.set('toJSON', {
  transform: (doc) => ({
    id: doc._id.toString(),
    name: doc.name,
    description: doc.description,
    status: doc.status,
    dueDate: doc.dueDate ? doc.dueDate.toISOString().slice(0, 10) : null,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  }),
});

export const Project = mongoose.model('Project', projectSchema);
