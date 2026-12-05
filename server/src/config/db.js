
import mongoose from 'mongoose';

export const connectDB = async () => {
  const mongoUri = process.env.MONGODB_URI;

  if (!mongoUri) {
    throw new Error('MONGODB_URI is missing from the environment.');
  }

  await mongoose.connect(mongoUri, {
    serverSelectionTimeoutMS: 10000,
  });

  console.log(
    `[MongoDB] Connected to database "${mongoose.connection.name}" at ${mongoose.connection.host}`
  );
};

export const closeDB = async () => {
  await mongoose.disconnect();
};
