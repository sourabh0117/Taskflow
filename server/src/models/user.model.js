import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 50 },
    email: { type: String, required: true, unique: true, trim: true, lowercase: true },
    // Never returned by queries unless explicitly requested.
    passwordHash: { type: String, required: true, select: false },
  },
  { timestamps: true },
);

// Allow-list what may leave the server.
userSchema.set('toJSON', {
  transform: (doc) => ({
    id: doc._id.toString(),
    name: doc.name,
    email: doc.email,
    createdAt: doc.createdAt,
  }),
});

export const User = mongoose.model('User', userSchema);
