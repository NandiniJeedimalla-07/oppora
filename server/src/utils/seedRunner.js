import dotenv from 'dotenv';
import { connectDB, closeDB } from '../config/db.js';
import { seedDatabase } from './seedData.js';
import User from '../models/User.js';
import Post from '../models/Post.js';
import Application from '../models/Application.js';
import Registration from '../models/Registration.js';
import Notification from '../models/Notification.js';

dotenv.config();

const run = async () => {
  console.log('[Seed Runner] Connecting to database...');
  await connectDB();

  console.log('[Seed Runner] Clearing existing collections for fresh seed...');
  await User.deleteMany({});
  await Post.deleteMany({});
  await Application.deleteMany({});
  await Registration.deleteMany({});
  await Notification.deleteMany({});

  await seedDatabase();
  console.log('[Seed Runner] Database successfully seeded with clean demo records!');

  process.exit(0);
};

run();
