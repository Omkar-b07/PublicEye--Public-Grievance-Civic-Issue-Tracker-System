import mongoose from 'mongoose';
import User from '../models/User.js';
import Upvote from '../models/Upvote.js';

export default async function connectDB(uri) {
  await mongoose.connect(uri);
  // Wait for unique indexes without dropping or rebuilding existing collections.
  try {
    await Promise.all([User.init(), Upvote.init()]);
  } catch (cause) {
    throw new Error('MongoDB index initialization failed', { cause });
  }
}
