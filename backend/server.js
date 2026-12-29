import 'dotenv/config';
import connectDB from './config/db.js';
import { createApp } from './app.js';

try {
  const app = createApp();
  if (process.env.NODE_ENV === 'production' && !process.env.MONGODB_URI) throw new Error();
  await connectDB(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/publiceye');
  const port = Number(process.env.PORT || 8000);
  app.listen(port, () => console.log('PublicEye API started.'));
} catch {
  console.error('Unable to start PublicEye. Check JWT settings, MongoDB connectivity and indexes.');
  process.exit(1);
}
