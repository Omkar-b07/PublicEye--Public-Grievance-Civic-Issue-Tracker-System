import { overdueQuery, slaTarget } from '../utils/sla.js';
import express from 'express';
import User from '../models/User.js';
import Issue from '../models/Issue.js';
import { protect, seniorOrAdmin } from '../middleware/auth.js';

import { idParam, responses, toResponse } from '../utils/issueAccess.js';
import { asyncRoute, invalid, text } from '../utils/validation.js';

const router = express.Router();
router.param('id', idParam);

router.use(protect, seniorOrAdmin);

// All filter dimensions are evaluated locally against this complete, projected set.
router.get('/overview', asyncRoute(async (req, res) => {
  if (Object.keys(req.query).length) invalid('Unexpected reporting parameters.');
  const [rows, departments] = await Promise.all([
    Issue.find().select('title status category priority address latitude longitude image_url created_at assigned_to resolved_at escalated_at is_false_resolution feedback_rating')
      .sort({ created_at: -1, _id: -1 }).lean(),
    User.find({ role: 'department' }).select('name').sort({ name: 1 }).lean(),
  ]);
  res.json({
    issues: rows.map(({ _id, ...row }) => ({ ...row, id: _id, deadline_at: slaTarget(row) })),
    departments: departments.map(d => ({ id: d._id, name: d.name })),
  });
}));

router.get('/issues/:id/photo', asyncRoute(async (req, res) => {
  const issue = await Issue.findById(req.params.id).select('+repair_photo');
  if (!issue?.repair_photo) invalid('Photo not found.', 404);
  res.type('image/webp').send(issue.repair_photo);
}));

router.get('/issues', asyncRoute(async (req, res) => {
  const query = {
    escalated_at: { $ne: null },
    $or: [
      { status: { $ne: 'RESOLVED' } },
      { is_false_resolution: true },
    ],
  };

  const issues = await Issue.find(query).sort({ escalated_at: 1 });
  res.json(await responses(issues, req.user));
}));

router.get('/overdue', asyncRoute(async (req, res) => {
  const issues = await Issue.find(overdueQuery(new Date())).sort({ created_at: 1 });
  res.json(await responses(issues, req.user));
}));

function fields(req, allowed) {
  if (Object.keys(req.query).length || Object.keys(req.body).some(k => !allowed.includes(k))) {
    invalid('Unexpected action parameters.');
  }
}

const disputed = { status: 'RESOLVED', is_false_resolution: true };

function decide(reopen) {
  return asyncRoute(async (req, res) => {
    fields(req, ['remarks']);
    const remarks = reopen || req.body.remarks != null ? text(req.body.remarks, 'decision remarks', 2000) : undefined;
    const at = new Date();
    const eligible = reopen ? { ...disputed, assigned_to: { $ne: null } } : {
      $or: [disputed, { status: 'IN_PROGRESS', escalated_at: { $ne: null } }, overdueQuery(at)],
    };
    const changes = reopen
      ? { status: 'IN_PROGRESS', work_started_at: null, resolved_at: null, escalated_at: null }
      : { status: 'RESOLVED', resolved_at: at };
    const event = reopen ? 'Reopened for department repair' : 'Resolved by senior authority';
    const issue = await Issue.findOneAndUpdate({
      _id: req.params.id, is_rejected: { $ne: true }, ...eligible,
    }, {
      $set: { ...changes, is_false_resolution: false },
      $push: { work_history: { event, at, remarks } },
    }, { returnDocument: 'after', runValidators: true });
    if (!issue) invalid('This complaint is no longer eligible for that decision. Refresh and try again.', 409);
    res.json(await toResponse(issue));
  });
}

router.put('/issues/:id/intervene', decide(false));
router.put('/issues/:id/reopen', decide(true));

router.post('/auto-escalate', asyncRoute(async (req, res) => {
  fields(req, ['ids']);
  const { ids } = req.body;
  if (ids !== undefined && (!Array.isArray(ids) || !ids.length || ids.length > 200 ||
      ids.some(id => typeof id !== 'string' || !/^[\w-]{1,128}$/.test(id)))) invalid('Invalid complaint selection.');
  const now = new Date();
  const query = { ...overdueQuery(now), escalated_at: null, is_rejected: { $ne: true } };
  if (ids) query._id = { $in: ids };
  const { modifiedCount: count } = await Issue.updateMany(query, {
    $set: { escalated_at: now },
    $push: { work_history: { event: 'Automatically escalated', at: now } },
  });
  res.json({ count, message: 'Auto-escalated ' + count + ' overdue issues.' });
}));

export default router;
