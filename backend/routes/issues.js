import express from 'express';
import Issue from '../models/Issue.js';
import Upvote from '../models/Upvote.js';
import { protect, adminOnly, citizenOnly } from '../middleware/auth.js';
import upload, { encodePhoto } from '../utils/imageUpload.js';

import { idParam, listIssues, toResponse, canRead, scope, reportFields, setStatus } from '../utils/issueAccess.js';
import { asyncRoute, text } from '../utils/validation.js';

const router = express.Router();
router.param('id', idParam);

const toMapPoint = (issue) => {
  return {
    id: issue.id,
    title: issue.title,
    category: issue.category,
    status: issue.status,
    priority: issue.priority,
    upvotes: issue.upvotes,
    latitude: issue.latitude,
    longitude: issue.longitude,
    address: issue.address,
  };
};

router.post('', protect, citizenOnly, upload.single('image'), asyncRoute(async (req, res) => {
  const fields = reportFields(req.body);
  const issue = new Issue({
    ...fields,
    created_by: req.user.id,
    status: 'PENDING',
  });

  if (req.file) {
    issue.original_photo = await encodePhoto(req.file);
    issue.image_url = '/issues/' + issue.id + '/photo';
  }
  await issue.save();

  const response = await toResponse(issue, req.user);
  res.status(201).json(response);
}));

router.get('', protect, asyncRoute(async (req, res) => {
  res.json(await listIssues(req));
}));

router.get('/map', protect, asyncRoute(async (req, res) => {
  const query = scope(req.user);
  if (req.user.role !== 'citizen') query.is_verified = true;
  const issues = await Issue.find(query);
  const mapPoints = issues.map(toMapPoint);

  res.json(mapPoints);
}));

router.get('/:id/photo', protect, asyncRoute(async (req, res) => {
  const issue = await Issue.findOne({ _id: req.params.id, ...scope(req.user) }).select('original_photo');
  if (!issue?.original_photo) return res.status(404).json({ detail: 'Photo not found.' });
  res.set('Cache-Control', 'private, no-store').type('image/webp').send(issue.original_photo);
}));

// Old records still point to local files. Require the same scope as complaint details.
export const legacyPhoto = [protect, asyncRoute(async (req, res) => {
  const { filename } = req.params;
  if (!/^[\w-]+\.(?:jpe?g|png|webp|gif)$/i.test(filename) ||
      !await Issue.exists({ ...scope(req.user), image_url: '/static/uploads/' + filename })) {
    return res.status(404).json({ detail: 'Photo not found.' });
  }
  res.set({ 'Cache-Control': 'private, no-store', 'Content-Security-Policy': "default-src 'none'; sandbox" });
  res.sendFile(filename, { root: req.app.locals.uploadDir, cacheControl: false }, error => {
    if (error && !res.headersSent) res.status(404).json({ detail: 'Photo not found.' });
  });
})];

router.get('/:id', protect, asyncRoute(async (req, res) => {
  const issue = await Issue.findById(req.params.id);
  if (!issue) {
    return res.status(404).json({ detail: 'Issue not found' });
  }

  if (!canRead(req.user, issue)) {
    return res.status(403).json({ detail: 'Not authorized to view this issue' });
  }

  const response = await toResponse(issue, req.user);
  res.json(response);
}));

router.post('/:id/upvote', protect, asyncRoute(async (req, res) => {
  const issue = await Issue.findById(req.params.id);
  if (!issue) {
    return res.status(404).json({ detail: 'Issue not found' });
  }

  if (!canRead(req.user, issue)) return res.status(403).json({ detail: 'Access denied.' });
  const existing = await Upvote.findOne({
    user_id: req.user.id,
    issue_id: req.params.id,
  });

  let user_has_upvoted = false;

  if (existing) {
    await Upvote.findByIdAndDelete(existing.id);
    issue.upvotes = Math.max(0, issue.upvotes - 1);
    user_has_upvoted = false;
  } else {
    const upvote = new Upvote({
      user_id: req.user.id,
      issue_id: req.params.id,
    });
    await upvote.save();
    issue.upvotes += 1;
    user_has_upvoted = true;
  }

  await issue.save();

  res.json({
    issue_id: issue.id,
    upvotes: issue.upvotes,
    user_has_upvoted,
  });
}));

router.put('/:id/status', protect, adminOnly, asyncRoute(async (req, res) => {
  const { status } = req.body;
  if (!status) {
    return res.status(422).json({ detail: 'Missing field: status' });
  }

  const issue = await Issue.findById(req.params.id);
  if (!issue) {
    return res.status(404).json({ detail: 'Issue not found' });
  }

  setStatus(issue, status);
  await issue.save();

  const response = await toResponse(issue, req.user);
  res.json(response);
}));

router.delete('/:id', protect, adminOnly, asyncRoute(async (req, res) => {
  const issue = await Issue.findById(req.params.id);
  if (!issue) {
    return res.status(404).json({ detail: 'Issue not found' });
  }

  await Issue.findByIdAndDelete(req.params.id);
  await Upvote.deleteMany({ issue_id: req.params.id });

  res.status(204).end();
}));

router.post('/:id/feedback', protect, asyncRoute(async (req, res) => {
  const { rating, text: comment } = req.body;
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return res.status(422).json({ detail: 'Rating must be a whole number from 1 to 5.' });
  }

  const issue = await Issue.findById(req.params.id);
  if (!issue) {
    return res.status(404).json({ detail: 'Issue not found' });
  }

  if (issue.created_by !== req.user.id) {
    return res.status(403).json({ detail: 'Only the original creator can submit feedback.' });
  }

  if (issue.status !== 'RESOLVED') {
    return res.status(400).json({ detail: 'Feedback can only be submitted for resolved issues.' });
  }

  if (issue.feedback_rating !== null) {
    return res.status(400).json({ detail: 'Feedback has already been submitted for this issue.' });
  }

  // A rating and a dispute compete for the same outstanding resolution.
  const updated = await Issue.findOneAndUpdate({
    _id: issue.id, created_by: req.user.id, status: 'RESOLVED', is_false_resolution: { $ne: true },
    feedback_rating: null, resolved_at: issue.resolved_at,
  }, {
    $set: { feedback_rating: rating, feedback_text: comment == null || comment === '' ? null : text(comment, 'feedback', 1500) },
    $push: { work_history: { event: 'Citizen feedback', at: new Date() } },
  }, { returnDocument: 'after' });
  if (!updated) return res.status(409).json({ detail: 'This resolution is no longer available for feedback.' });

  const response = await toResponse(updated, req.user);
  res.json(response);
}));

router.post('/:id/flag-false', protect, asyncRoute(async (req, res) => {
  const issue = await Issue.findById(req.params.id);
  if (!issue) {
    return res.status(404).json({ detail: 'Issue not found' });
  }

  if (issue.created_by !== req.user.id) {
    return res.status(403).json({ detail: 'Only the original creator can flag a false resolution.' });
  }

  if (issue.status !== 'RESOLVED') {
    return res.status(400).json({ detail: 'Only resolved issues can be flagged.' });
  }

  if (issue.is_false_resolution) {
    return res.status(400).json({ detail: 'This issue has already been flagged.' });
  }

  const reason = req.body.reason == null ? undefined : text(req.body.reason, 'dispute reason', 1500);
  const at = new Date();
  const disputed = await Issue.findOneAndUpdate({
    _id: issue.id, created_by: req.user.id, status: 'RESOLVED', is_false_resolution: { $ne: true },
    feedback_rating: null, resolved_at: issue.resolved_at,
  }, {
    $set: { is_false_resolution: true, escalated_at: at },
    $push: { work_history: { event: 'Resolution disputed', at, remarks: reason } },
  }, { returnDocument: 'after' });
  if (!disputed) return res.status(409).json({ detail: 'This resolution is no longer available to dispute.' });
  const response = await toResponse(disputed, req.user);
  res.json(response);
}));

export default router;
