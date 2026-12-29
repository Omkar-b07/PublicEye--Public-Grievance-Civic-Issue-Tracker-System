import { deadline } from './reports';

export function overdue(issue, now) {
  return issue.status === 'IN_PROGRESS' && !issue.resolved_at && deadline(issue, now) === 'Overdue';
}

export function averageResolution(issues) {
  const durations = issues.filter(i => i.status === 'RESOLVED' && i.resolved_at && i.created_at)
    .map(i => Date.parse(i.resolved_at) - Date.parse(i.created_at)).filter(ms => ms >= 0);
  if (!durations.length) return null;
  const minutes = durations.reduce((sum, value) => sum + value, 0) / durations.length / 60000;
  if (minutes < 1) return 'Under 1 min';
  if (minutes < 60) return Math.round(minutes) + ' min';
  return minutes < 1440 ? (minutes / 60).toFixed(1) + ' hr' : (minutes / 1440).toFixed(1) + ' days';
}

export function workloads(issues, departments, now) {
  const teams = new Map(departments.map(d => [d.id, { ...d, reports: [] }]));
  for (const issue of issues) {
    const id = issue.assigned_to;
    if (!id) continue;
    if (!teams.has(id)) teams.set(id, { id, name: issue.assignee?.name || 'Former department', reports: [] });
    teams.get(id).reports.push(issue);
  }
  return [...teams.values()].map(({ id, name, reports }) => ({
    id, name, total: reports.length,
    active: reports.filter(i => i.status === 'IN_PROGRESS').length,
    resolved: reports.filter(i => i.status === 'RESOLVED').length,
    late: reports.filter(i => overdue(i, now)).length,
    average: averageResolution(reports),
  })).sort((a, b) => b.active - a.active || a.name.localeCompare(b.name));
}
