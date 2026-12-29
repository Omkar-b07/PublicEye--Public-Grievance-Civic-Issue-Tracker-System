import mongoose from 'mongoose';
import { randomUUID } from 'node:crypto';

function publicUser(doc) {
  const { id, name, email, phone, role, created_at } = doc;
  return { id, name, email, phone, role, created_at };
}

const userSchema = new mongoose.Schema({
  _id: { type: String, default: () => randomUUID() },
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, trim: true, lowercase: true },
  // Optional fields must be absent rather than null for sparse unique indexes.
  phone: { type: String, unique: true, sparse: true, trim: true },
  password_hash: {
    type: String,
    required() { return !this.google_sub; },
    select: false,
  },
  google_sub: { type: String, unique: true, sparse: true, select: false },
  reset_digest: { type: String, select: false },
  reset_expires: { type: Date, select: false },
  session_version: { type: Number, default: 0, select: false },
  role: {
    type: String,
    enum: ['citizen', 'admin', 'department', 'senior_authority'],
    default: 'citizen',
  },
  created_at: { type: Date, default: Date.now },
}, {
  toJSON: { transform: publicUser },
  toObject: { transform: publicUser },
});

export default mongoose.model('User', userSchema);
