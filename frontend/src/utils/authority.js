const time = value => value ? Date.parse(value) : NaN;
const mean = values => values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;
const percent = (count, total) => total ? 100 * count / total : null;

export const disputed = i => i.is_false_resolution === true;
export const resolved = i => i.status === 'RESOLVED' && !disputed(i);
export const active = i => i.status !== 'REJECTED' && !resolved(i);
export const escalated = i => active(i) && !!i.escalated_at;
export const overdue = (i, now) => i.status === 'IN_PROGRESS' && !i.resolved_at && time(i.deadline_at) < now;
export const reviewable = (i, now) => disputed(i) || (i.status === 'IN_PROGRESS' && (escalated(i) || overdue(i, now)));
export const queues = { total: () => true, active, resolved, overdue, escalated, disputed };

export function filterError(filters, teams) {
  const { from, to, department } = filters;
  for (const value of [from, to]) {
    if (value && (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(time(value)) ||
      new Date(value).toISOString().slice(0, 10) !== value)) return 'Enter a valid date.';
  }
  if (from && to && from > to) return 'The end date must be on or after the start date.';
  if (department && !teams.some(t => t.id === department)) return 'Choose an available department.';
  return '';
}

export function filterRows(rows, { from, to, department }) {
  const start = time(from);
  const end = time(to) + 86400000;
  return rows.filter(i => (!department || i.assigned_to === department) &&
    (!from || time(i.created_at) >= start) && (!to || time(i.created_at) < end));
}

export function summarize(rows, now) {
  const done = rows.filter(resolved);
  const dated = done.filter(i => time(i.resolved_at) >= time(i.created_at));
  const measured = dated.filter(i => time(i.deadline_at) >= time(i.created_at));
  const onTime = measured.filter(i => time(i.resolved_at) <= time(i.deadline_at)).length;
  const ratings = rows.map(i => i.feedback_rating).filter(v => Number.isInteger(v) && v >= 1 && v <= 5);
  return {
    ...Object.fromEntries(Object.entries(queues).map(([key, test]) => [key, rows.filter(i => test(i, now)).length])),
    hours: mean(dated.map(i => (time(i.resolved_at) - time(i.created_at)) / 3600000)),
    completion: percent(done.length, rows.length),
    compliance: percent(onTime, measured.length), measured: measured.length, onTime,
    rating: mean(ratings), ratings: ratings.length,
  };
}

export function performanceByTeam(rows, teams, now) {
  const groups = new Map(teams.map(t => [t.id, []]));
  for (const row of rows) groups.get(row.assigned_to)?.push(row);
  return teams.map(t => ({ ...t, ...summarize(groups.get(t.id), now) }));
}

export function distribution(rows, key) {
  const groups = new Map();
  for (const row of rows) {
    const name = key(row);
    if (name) groups.set(name, (groups.get(name) || 0) + 1);
  }
  return Array.from(groups, ([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
}

export function breakdown(rows) {
  return {
    months: distribution(rows, i => Number.isFinite(time(i.created_at)) ?
      new Date(i.created_at).toISOString().slice(0, 7) : null).sort((a, b) => a.name.localeCompare(b.name)),
    categories: distribution(rows, i => i.category || 'Unspecified'),
    statuses: distribution(rows, i => disputed(i) ? 'Disputed' :
      i.status[0] + i.status.slice(1).toLowerCase().replace('_', ' ')),
  };
}

export function csv(records) {
  const cell = value => {
    const raw = String(value ?? '');
    // Escape formula initiators even after whitespace, BOM and control characters.
    const safe = /^[\s\p{C}]*[=+@\-＝＋＠－]|^[\t\r\n]/u.test(raw) ? "'" + raw : raw;
    return '"' + safe.replaceAll('"', '""') + '"';
  };
  return '\uFEFF' + records.map(row => row.map(cell).join(',')).join('\r\n') + '\r\n';
}

export const teamColumns = {
  name: 'Department', total: 'Assigned', active: 'Pending work', resolved: 'Resolved', overdue: 'Overdue',
  hours: 'Avg. hours', completion: 'Resolved %', rating: 'Rating / 5', compliance: 'SLA %',
};

const rounded = value => typeof value === 'number' ? Number(value.toFixed(2)) : value;
export function teamCSV(teams) {
  return csv([Object.values(teamColumns), ...teams.map(team => Object.keys(teamColumns).map(key => rounded(team[key])))]);
}

export function analyticsCSV(stats, groups) {
  return csv([['Section', 'Measure', 'Value'],
    ...Object.entries(stats).map(([key, value]) => ['Summary', key, rounded(value)]),
    ...Object.entries(groups).flatMap(([section, entries]) => entries.map(i => [section, i.name, i.value]))]);
}
