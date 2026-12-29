import mongoose from 'mongoose';
import { randomUUID } from 'node:crypto';

const issueSchema = new mongoose.Schema({
  _id: {
    type: String,
    default: () => randomUUID(),
  },
  title: {
    type: String,
    required: true,
    trim: true,
  },
  description: {
    type: String,
    required: true,
  },
  category: {
    type: String,
    required: true,
  },
  address: {
    type: String,
    default: null,
  },
  image_url: {
    type: String,
    default: null,
  },
  latitude: {
    type: Number,
    required: true,
  },
  longitude: {
    type: Number,
    required: true,
  },
  status: {
    type: String,
    enum: ['PENDING', 'VERIFIED', 'IN_PROGRESS', 'RESOLVED', 'REJECTED'],
    default: 'PENDING',
  },
  priority: {
    type: String,
    enum: ['LOW', 'MEDIUM', 'HIGH'],
    default: 'MEDIUM',
  },
  is_verified: {
    type: Boolean,
    default: false,
  },
  is_rejected: {
    type: Boolean,
    default: false,
  },
  upvotes: {
    type: Number,
    default: 0,
  },
  feedback_rating: {
    type: Number,
    default: null,
  },
  feedback_text: {
    type: String,
    default: null,
  },
  is_false_resolution: {
    type: Boolean,
    default: false,
  },
  created_at: {
    type: Date,
    default: Date.now,
  },
  work_started_at: Date,
  // Keep image bytes out of lists, details and ordinary issue queries.
  original_photo: { type: Buffer, select: false },
  repair_photo: { type: Buffer, select: false },
  has_repair_photo: Boolean,
  work_history: {
    type: [new mongoose.Schema({
      event: { type: String, required: true }, at: { type: Date, required: true },
      remarks: { type: String, maxlength: 2000 },
    }, { _id: false })],
    default: undefined,
  },
  resolved_at: {
    type: Date,
    default: null,
  },
  escalated_at: {
    type: Date,
    default: null,
  },
  created_by: {
    type: String,
    required: true,
    ref: 'User',
  },
  assigned_to: {
    type: String,
    default: null,
    ref: 'User',
  },
}, {
  toJSON: {
    virtuals: true,
    transform: (doc, ret) => {
      ret.id = ret._id;
      delete ret._id;
      delete ret.__v;
      delete ret.original_photo;
      delete ret.repair_photo;
      return ret;
    }
  },
  toObject: {
    virtuals: true,
    transform: (doc, ret) => {
      ret.id = ret._id;
      delete ret._id;
      delete ret.__v;
      delete ret.original_photo;
      delete ret.repair_photo;
      return ret;
    }
  }
});

issueSchema.virtual('id').get(function() {
  return this._id;
});

const Issue = mongoose.model('Issue', issueSchema);

export default Issue;
