import mongoose from 'mongoose';

export async function connectDB(uri) {
  // Fail fast at startup instead of the 30s driver default.
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10_000 });
}

export async function disconnectDB() {
  await mongoose.disconnect();
}
