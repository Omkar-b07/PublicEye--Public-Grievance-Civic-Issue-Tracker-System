import mongoose from 'mongoose';
import { homedir } from 'node:os';
import path from 'node:path';
import { randomBytes, createHash } from 'node:crypto';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { services } from './scenarios.js';

const home = path.join(homedir(), '.publiceye-demo');
export const uploads = path.join(home, 'uploads');
export const reportId = key => createHash('sha256').update('publiceye-demo-v1-' + key).digest('hex').slice(0, 32);
const names = ['Mira Kulkarni', 'Neel Shah', 'Riya Das', 'Sahil Jain', 'Kavya Nair',
  'Dev Mehta', 'Leela Rao', 'Ishaan Roy', 'Pia Menon', 'Amir Ali'];
export const accounts = [
  ...names.map((name, i) => ['citizen' + i, name, 'citizen']),
  ['admin', 'Tara Joshi', 'admin'], ['senior', 'Arun Sen', 'senior_authority'],
  ...Object.entries(services).map(([key, name]) => [key, name, 'department']),
].map(([key, name, role]) => ({ _id: 'demo-' + key, name, role, email: 'demo.' + key + '@example.com' }));

export async function credentials(create = false) {
  const file = path.join(home, 'accounts.json');
  if (create) {
    await mkdir(uploads, { recursive: true, mode: 0o700 });
    const data = { anchor: new Date(), accounts: accounts.map(({ _id, email }) =>
      ({ _id, email, password: randomBytes(24).toString('base64url') })) };
    try {
      await writeFile(file, JSON.stringify(data, null, 2), { flag: 'wx', mode: 0o600 });
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
    }
  }
  return JSON.parse(await readFile(file, 'utf8'));
}

export async function local(run) {
  try {
    if (process.argv.length !== 2 || !['', 'development', 'test'].includes(process.env.NODE_ENV || '') ||
        ['RENDER','VERCEL','MONGO_URI','MONGODB_URI','DATABASE_URL','MONGO_URL'].some(k => process.env[k])) {
      throw Error('Local demo only. Remove hosting, database overrides and extra arguments.');
    }
    await mongoose.connect('mongodb://127.0.0.1:27019/publiceye_demo?directConnection=true',
      { autoIndex: false, autoCreate: false, serverSelectionTimeoutMS: 5000 });
    const { db, name, host, port } = mongoose.connection;
    const { parsed } = await db.admin().command({ getCmdLineOpts: 1 });
    if (host !== '127.0.0.1' || port !== 27019 || name !== 'publiceye_demo' ||
        parsed.net?.bindIp !== host || parsed.net.port !== port || parsed.replication || parsed.sharding) {
      throw Error('Refusing unverified demo target.');
    }
    await run();
  } finally {
    await mongoose.disconnect();
  }
}
