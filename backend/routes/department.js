import express from 'express';
import sharp from 'sharp';
import Issue from '../models/Issue.js';
import { protect, departmentOrAdmin } from '../middleware/auth.js';
import { idParam, responses, scope, toResponse } from '../utils/issueAccess.js';
import { asyncRoute, invalid, text } from '../utils/validation.js';
import { deadlineFor } from '../utils/sla.js';
import upload from '../utils/imageUpload.js';

const router = express.Router();
router.param('id', idParam);
router.use(protect, departmentOrAdmin);

const withDeadline = issue => ({ ...issue, deadline_at: deadlineFor(issue) });

router.get('/issues', asyncRoute(async (req, res) => {
  // Return the complete assignment set, including disputed and rejected work.
  const query = req.user.role === 'department' ? scope(req.user) : { assigned_to: { $ne: null } };
  const issues = await Issue.find(query).sort({ created_at: -1 });
  res.json((await responses(issues, req.user)).map(withDeadline));
}));

router.get('/issues/:id/photo', asyncRoute(async (req, res) => {
  const issue = await Issue.findOne({ _id: req.params.id, ...scope(req.user) }).select('+repair_photo');
  if (!issue?.repair_photo) invalid('Photo not found.', 404);
  res.type('image/webp').send(issue.repair_photo);
}));

const active = {
  status: 'IN_PROGRESS', resolved_at: null, is_rejected: { $ne: true }, is_false_resolution: { $ne: true },
};

// Authorize before buffering uploads. Recheck ownership and state in the atomic write.
const assigned = asyncRoute(async (req, res, next) => {
  const issue = await Issue.findById(req.params.id).select('assigned_to');
  if (!issue) invalid('Issue not found.', 404);
  if (!issue.assigned_to || (req.user.role === 'department' && issue.assigned_to !== req.user.id)) {
    invalid('This report is not assigned to your department.', 403);
  }
  req.assignment = { _id: issue.id, assigned_to: issue.assigned_to, ...active };
  next();
});

async function record(req, res, condition, fields, event) {
  const issue = await Issue.findOneAndUpdate({ ...req.assignment, ...condition }, {
    $set: fields, $push: { work_history: event },
  }, { returnDocument: 'after', runValidators: true });
  if (!issue) invalid('This action is unavailable in the current state. Refresh the report.', 409);
  res.json(withDeadline(await toResponse(issue, req.user)));
}

router.put('/issues/:id/start', assigned, asyncRoute(async (req, res) => {
  const at = new Date();
  await record(req, res, { work_started_at: null }, { work_started_at: at }, { event: 'Work started', at });
}));

async function repairPhoto(file) {
  const types = { jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif' };
  try {
    const image = sharp(file.buffer, { limitInputPixels: 40000000, failOn: 'warning' });
    const { format, pages } = await image.metadata();
    if (types[format] === file.mimetype && !(pages > 1)) {
      return await image.rotate().resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 85 }).toBuffer();
    }
  } catch {
    // Decode errors may contain file details. Return a uniform validation message.
  }
  invalid('Choose a valid still JPEG, PNG, WebP or GIF image up to 40 megapixels.');
}

router.put('/issues/:id/resolve', assigned, upload.single('image'), asyncRoute(async (req, res) => {
  const value = req.body.remarks;
  const remarks = value == null || value === '' ? undefined : text(value, 'resolution remarks', 2000);
  const photo = req.file ? await repairPhoto(req.file) : null;
  const at = new Date();
  const fields = { status: 'RESOLVED', resolved_at: at };
  if (photo) Object.assign(fields, { repair_photo: photo, has_repair_photo: true });
  await record(req, res, { work_started_at: { $ne: null } }, fields, { event: 'Work resolved', at, remarks });
}));

router.put('/issues/:id/escalate', assigned, asyncRoute(async (req, res) => {
  const at = new Date();
  await record(req, res, { escalated_at: null }, { escalated_at: at }, { event: 'Escalated for review', at });
}));

export default router;
