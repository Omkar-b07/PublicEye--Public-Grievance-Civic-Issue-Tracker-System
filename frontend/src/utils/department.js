export function phase(issue) {
  if (issue.is_rejected || issue.status === 'REJECTED') return 'Rejected';
  if (issue.is_false_resolution) return 'Disputed';
  if (issue.status === 'RESOLVED') return 'Resolved';
  if (issue.status !== 'IN_PROGRESS' || issue.resolved_at) return 'Awaiting review';
  return issue.work_started_at ? 'In progress' : 'Assigned';
}

export function remaining(issue, now) {
  return issue.deadline_at ? Date.parse(issue.deadline_at) - now.getTime() : NaN;
}

export function active(issue) {
  return ['Assigned', 'In progress'].includes(phase(issue));
}

export function queueFor(issues, view, now) {
  switch (view) {
    case 'working': return issues.filter(i => phase(i) === 'In progress');
    case 'resolved': return issues.filter(i => phase(i) === 'Resolved');
    case 'overdue': return issues.filter(i => active(i) && remaining(i, now) < 0);
    case 'escalated': return issues.filter(i => i.escalated_at && (active(i) || phase(i) === 'Disputed'));
    default: return issues;
  }
}

export function timeLeft(ms) {
  if (!Number.isFinite(ms)) return null;
  const minutes = Math.ceil(Math.abs(ms) / 60000);
  const hours = Math.floor(minutes / 60);
  const duration = hours >= 24 ? Math.floor(hours / 24) + 'd ' + hours % 24 + 'h'
    : hours ? hours + 'h ' + minutes % 60 + 'm' : minutes + 'm';
  return ms < 0 ? 'Overdue by ' + duration : duration + ' left';
}

export function sortReports(issues, sort) {
  const priorities = { HIGH: 3, MEDIUM: 2, LOW: 1 };
  const deadline = i => Date.parse(i.deadline_at) || Infinity;
  return issues.sort((a, b) => {
    const newest = Date.parse(b.created_at) - Date.parse(a.created_at);
    if (sort === 'oldest') return -newest;
    if (sort === 'urgency') return priorities[b.priority] - priorities[a.priority] || deadline(a) - deadline(b) || newest;
    if (sort === 'deadline') return deadline(a) - deadline(b) || newest;
    return newest;
  });
}

// Legacy assignments only have the original timestamps. Never infer a work start.
export function history(issue) {
  const events = [...(issue.work_history || [])];
  for (const [event, at] of [['Submitted', issue.created_at], ['Work started', issue.work_started_at],
    ['Escalated', issue.escalated_at], ['Resolved', issue.resolved_at]]) {
    if (at && !events.some(entry => entry.at === at)) events.push({ event, at });
  }
  return events.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
}
