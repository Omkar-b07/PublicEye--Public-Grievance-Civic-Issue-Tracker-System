import Issue from '../models/Issue.js';
import User from '../models/User.js';
import Upvote from '../models/Upvote.js';
import { invalid, text } from './validation.js';

export const statuses = ['PENDING', 'VERIFIED', 'IN_PROGRESS', 'RESOLVED', 'REJECTED'];
const priorities = ['LOW', 'MEDIUM', 'HIGH'];

export function scope(user) {
  if (user.role === 'citizen') return { created_by: user.id };
  if (user.role === 'department') return { assigned_to: user.id };
  return {};
}

export function canRead(user, issue) {
  return Object.entries(scope(user)).every(([key, value]) => issue[key] === value);
}

export function idParam(req, res, next, value) {
  if (!/^[\w-]{1,128}$/.test(value)) invalid('Invalid identifier.');
  next();
}

function choice(value, field, choices) {
  const result = text(value, field, 20).toUpperCase();
  if (!choices.includes(result)) invalid(`Invalid ${field}.`);
  return result;
}

function coordinate(value, max) {
  if (typeof value !== 'number' && (typeof value !== 'string' || !/^-?\d+(\.\d+)?$/.test(value))) invalid('Invalid coordinates.');
  const n = Number(value);
  if (!Number.isFinite(n) || Math.abs(n) > max) invalid('Coordinates out of range.');
  return n;
}

export function reportFields(body) {
  return {
    title: text(body.title, 'title', 160),
    description: text(body.description, 'description', 3000),
    category: text(body.category, 'category', 80),
    priority: choice(body.priority ?? 'MEDIUM', 'priority', priorities),
    address: body.address == null || body.address === '' ? null : text(body.address, 'address', 500),
    latitude: coordinate(body.latitude, 90),
    longitude: coordinate(body.longitude, 180),
  };
}

export function setStatus(issue, value) {
  const status = choice(value, 'status', statuses);
  issue.status = status;
  issue.is_verified = ['VERIFIED', 'IN_PROGRESS', 'RESOLVED'].includes(status);
  issue.is_rejected = status === 'REJECTED';
  issue.resolved_at = status === 'RESOLVED' ? new Date() : null;
}

function pageNumber(value, min, max) {
  if (typeof value !== 'string' || !/^\d+$/.test(value) || Number(value) < min || Number(value) > max) {
    invalid('Invalid pagination.');
  }
  return Number(value);
}

export async function listIssues(req, max = 100) {
  const { skip = '0', limit = String(max), status, priority, category, search, verified_only } = req.query;
  const query = scope(req.user);
  if (verified_only !== undefined) {
    if (!['true', 'false'].includes(verified_only)) invalid('Invalid verification filter.');
    if (verified_only === 'true') query.is_verified = true;
  }
  if (status) query.status = choice(status, 'status', statuses);
  if (priority) query.priority = choice(priority, 'priority', priorities);
  if (category) query.category = text(category, 'category', 80);
  if (search) {
    const literal = text(search, 'search term', 100).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(literal, 'i');
    query.$or = [{ title: regex }, { description: regex }];
  }
  const issues = await Issue.find(query).sort({ created_at: -1, _id: -1 })
    .skip(pageNumber(skip, 0, Number.MAX_SAFE_INTEGER)).limit(pageNumber(limit, 1, max));
  return responses(issues, req.user);
}

// Return only display identities. Do not embed email or phone in issue payloads.
export async function responses(issues, user) {
  const ids = issues.flatMap(i => [i.created_by, i.assigned_to]).filter(Boolean);
  const [people, votes] = await Promise.all([
    User.find({ _id: { $in: ids } }).select('name role'),
    user ? Upvote.find({ user_id: user.id, issue_id: { $in: issues.map(i => i.id) } }) : [],
  ]);
  const byId = new Map(people.map(p => [p.id, { id: p.id, name: p.name, role: p.role }]));
  const voted = new Set(votes.map(v => v.issue_id));
  return issues.map(issue => ({
    ...issue.toObject(), creator: byId.get(issue.created_by) || null,
    assignee: byId.get(issue.assigned_to) || null, user_has_upvoted: voted.has(issue.id),
  }));
}

export async function toResponse(issue, user) {
  return (await responses([issue], user))[0];
}
