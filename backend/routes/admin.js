import express from 'express';
import Issue from '../models/Issue.js';
import User from '../models/User.js';
import Upvote from '../models/Upvote.js';
import { protect, adminOnly } from '../middleware/auth.js';
import { findSimilarIssues } from '../utils/duplicateDetection.js';

import { idParam, listIssues, toResponse, setStatus } from '../utils/issueAccess.js';
import { asyncRoute } from '../utils/validation.js';

const router = express.Router();
router.param('id', idParam);

router.use(protect, adminOnly);

router.get('/issues', asyncRoute(async (req, res) => {
  res.json(await listIssues(req, 200));
}));

router.get('/users', asyncRoute(async (req, res) => {
  const { skip = '0', limit = '100' } = req.query;
  const integer = value => typeof value === 'string' && /^\d+$/.test(value) && Number.isSafeInteger(Number(value));
  if (!integer(skip) || !integer(limit) || Number(limit) < 1 || Number(limit) > 100) {
    return res.status(422).json({ detail: 'Invalid pagination' });
  }
  const users = await User.find().select('name role created_at').sort({ _id: 1 })
    .skip(Number(skip)).limit(Number(limit));
  res.set('Cache-Control', 'no-store');
  res.json(users.map(({ id, name, role, created_at }) => ({ id, name, role, created_at })));
}));

router.get('/departments', asyncRoute(async (req, res) => {
  const depts = await User.find({ role: 'department' }).select('name role');
  res.json(depts);
}));

router.put('/issues/:id/verify', asyncRoute(async (req, res) => {
  const issue = await Issue.findOneAndUpdate({ _id: req.params.id, status: 'PENDING' }, {
    $set: { is_verified: true, is_rejected: false, status: 'VERIFIED' },
    $push: { work_history: { event: 'Verified', at: new Date() } },
  }, { returnDocument: 'after' });
  if (!issue) {
    if (!await Issue.exists({ _id: req.params.id })) return res.status(404).json({ detail: 'Issue not found' });
    return res.status(409).json({ detail: 'Only pending reports can be verified. Refresh the report.' });
  }

  const response = await toResponse(issue);
  res.json(response);
}));

router.put('/issues/:id/reject', asyncRoute(async (req, res) => {
  const issue = await Issue.findById(req.params.id);
  if (!issue) {
    return res.status(404).json({ detail: 'Issue not found' });
  }

  issue.is_rejected = true;
  issue.is_verified = false;
  issue.status = 'REJECTED';
  issue.work_history = [...(issue.work_history || []), { event: 'Rejected by administrator', at: new Date() }];
  await issue.save();

  const response = await toResponse(issue);
  res.json(response);
}));

router.put('/issues/:id/assign', asyncRoute(async (req, res) => {
  const { assigned_to } = req.body;
  if (typeof assigned_to !== 'string' || !/^[\w-]{1,128}$/.test(assigned_to)) {
    return res.status(422).json({ detail: 'Missing assigned_to field' });
  }

  const issue = await Issue.findById(req.params.id);
  if (!issue) {
    return res.status(404).json({ detail: 'Issue not found' });
  }

  const deptUser = await User.findById(assigned_to);
  if (!deptUser || deptUser.role !== 'department') {
    return res.status(400).json({ detail: 'Assigned user must be a valid department user' });
  }

  const assigned = await Issue.findOneAndUpdate({
    _id: issue.id, status: 'VERIFIED', is_false_resolution: { $ne: true }, is_rejected: { $ne: true },
  }, {
    $set: { assigned_to, status: 'IN_PROGRESS', is_verified: true, resolved_at: null, work_started_at: null },
    $push: { work_history: { event: 'Assigned to department', at: new Date() } },
  }, { returnDocument: 'after' });
  if (!assigned) return res.status(409).json({ detail: 'Only verified reports can be assigned.' });

  const response = await toResponse(assigned);
  res.json(response);
}));

router.put('/issues/:id/status', asyncRoute(async (req, res) => {
  const { status } = req.body;
  if (!status) {
    return res.status(422).json({ detail: 'Missing status field' });
  }

  const issue = await Issue.findById(req.params.id);
  if (!issue) {
    return res.status(404).json({ detail: 'Issue not found' });
  }

  setStatus(issue, status);
  await issue.save();

  const response = await toResponse(issue);
  res.json(response);
}));

router.get('/issues/:id/duplicates', asyncRoute(async (req, res) => {
  const target = await Issue.findById(req.params.id);
  if (!target) {
    return res.status(404).json({ detail: 'Issue not found' });
  }

  const allIssues = await Issue.find({ _id: { $ne: req.params.id } });
  const duplicates = findSimilarIssues(target, allIssues, req.params.id);

  const formattedDuplicates = duplicates.map(issue => ({
    id: issue.id,
    title: issue.title,
    category: issue.category,
    status: issue.status,
    priority: issue.priority,
    upvotes: issue.upvotes,
    latitude: issue.latitude,
    longitude: issue.longitude,
    address: issue.address,
  }));

  res.json({
    checked_issue_id: req.params.id,
    duplicates: formattedDuplicates,
    count: formattedDuplicates.length,
  });
}));

router.delete('/issues/:id', asyncRoute(async (req, res) => {
  const issue = await Issue.findById(req.params.id);
  if (!issue) {
    return res.status(404).json({ detail: 'Issue not found' });
  }

  await Issue.findByIdAndDelete(req.params.id);
  await Upvote.deleteMany({ issue_id: req.params.id });

  res.status(204).end();
}));

export default router;
