const hours = { HIGH: 24, MEDIUM: 72, LOW: 120 };

export function deadlineFor(issue) {
  if (issue.status !== 'IN_PROGRESS' || issue.resolved_at) return null;
  return slaTarget(issue);
}

export function slaTarget(issue) {
  const limit = hours[issue.priority];
  if (!limit || !issue.created_at) return null;
  return new Date(new Date(issue.created_at).getTime() + limit * 3600000);
}

export function overdueQuery(now) {
  return {
    status: 'IN_PROGRESS', resolved_at: null,
    $or: Object.entries(hours).map(([priority, duration]) => ({
      priority, created_at: { $lt: new Date(now.getTime() - duration * 3600000) },
    })),
  };
}
