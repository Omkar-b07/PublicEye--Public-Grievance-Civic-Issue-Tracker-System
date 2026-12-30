import 'dotenv/config';
import connectDB from './config/db.js';
import { createApp } from './app.js';
import { startupFailure } from './config/startupFailure.js';

let stage = 'configuration';
try {
  const app = createApp();
  stage = 'missing MONGODB_URI';
  if (process.env.NODE_ENV === 'production' && !process.env.MONGODB_URI) throw new Error();
  stage = 'MongoDB connection';
  await connectDB(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/publiceye');
  stage = 'HTTP listener';
  const port = Number(process.env.PORT || 8000);
  app.listen(port, () => console.log('PublicEye API started.'))
    .on('error', fail);
} catch (error) {
  fail(error);
}

function fail(error) {
  console.error('Unable to start PublicEye: ' + startupFailure(stage, error));
  process.exit(1);
}
