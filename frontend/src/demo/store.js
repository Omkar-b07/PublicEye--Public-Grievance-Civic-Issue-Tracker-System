import { categories } from '../utils/categories.js';
import { roles } from '../utils/roles.js';

const hour = 3600000;
const people = ['Asha Rao', 'Sam Lee', 'Riya Shah', 'Alex Roy'];
const citizens = people.map((name, i) => ({ id: 'resident-' + i, name, role: 'citizen' }));
const departments = categories.slice(0, 6).map((name, i) => ({ id: 'team-' + i, name, role: 'department' }));
const accounts = {
  citizen: citizens[0], department: departments[0],
  admin: { id: 'review', role: 'admin', name: 'Maya Patel' },
  senior_authority: { id: 'oversight', role: 'senior_authority', name: 'Arun Mehta' },
};

// Team, title, location, age in hours, stage, reporter
const examples = [
  [0, 'Pothole beside the bus stop', 'Market Square', 2, 'pending', 0],
  [0, 'Deep pothole in the bus lane', 'Market Square', 3, 'pending', 1],
  [1, 'Leaking water main', 'Lake Road', 6, 'verified', 2],
  [0, 'Broken kerb at crossing', 'Library Lane', 9, 'assigned', 0],
  [3, 'Dark pedestrian crossing', 'Station Road', 12, 'pending', 3],
  [0, 'Uneven pavement near school', 'School Lane', 18, 'working', 2],
  [2, 'Overflowing recycling bins', 'West Park', 25, 'resolved', 0],
  [0, 'Drain cover still loose', 'Hill Street', 56, 'disputed', 1],
  [0, 'Flooded cycle lane', 'Bridge Road', 96, 'escalated', 0],
  [4, 'Fallen branch on footpath', 'Central Garden', 110, 'working', 3],
  [0, 'Missing ramp at junction', 'East Avenue', 140, 'working', 1],
  [5, 'Damaged safety railing', 'River Walk', 180, 'resolved', 2],
  [1, 'No water at public fountain', 'Town Hall', 250, 'resolved', 0],
  [3, 'Lamp flickers after dusk', 'Cedar Lane', 760, 'resolved', 3],
  [0, 'Faded pedestrian markings', 'Oak Street', 820, 'resolved', 0],
  [2, 'Missed waste collection', 'Park Avenue', 990, 'resolved', 2],
  [4, 'Damaged playground bench', 'West Park', 1510, 'resolved', 1],
  [0, 'Sunken paving stones', 'North Street', 1600, 'resolved', 3],
];

function report(id, fields, creator, timestamp) {
  const priority = fields.priority;
  const created_at = new Date(timestamp).toISOString();
  return { ...fields, id, creator, created_by: creator.id, status: 'PENDING', upvotes: 0,
    created_at, deadline_at: new Date(timestamp + hour * ({ HIGH: 24, MEDIUM: 72, LOW: 120 }[priority] || 72)).toISOString(),
    work_history: [{ event: 'Submitted', at: created_at }] };
}

function seed() {
  const now = Date.now();
  return examples.map(([team, title, address, age, stage, owner], i) => {
    const stamp = now - age * hour;
    const at = hours => new Date(stamp + hours * hour).toISOString();
    const point = i === 1 ? 0 : address === 'West Park' ? 6 : i;
    const row = report('PE-' + (1024 - i), {
      title, address, category: categories[team], priority: ['HIGH', 'MEDIUM', 'LOW'][i % 3],
      description: title + ' at ' + address + '. Please inspect the site and restore safe access.',
      latitude: 19.07 + Math.sin(point) * .025, longitude: 72.87 + Math.cos(point) * .026,
    }, citizens[owner], stamp);
    row.upvotes = i % 8;
    if (stage === 'pending') return row;
    row.status = 'VERIFIED';
    row.work_history.push({ event: 'Verified', at: at(1) });
    if (stage === 'verified') return row;
    Object.assign(row, { assigned_to: departments[team].id, assignee: departments[team], status: 'IN_PROGRESS' });
    row.work_history.push({ event: 'Assigned', at: at(2) });
    if (stage !== 'assigned') row.work_started_at = at(4);
    if (stage === 'escalated') row.escalated_at = at(80);
    if (stage === 'resolved' || stage === 'disputed') {
      row.status = 'RESOLVED';
      row.resolved_at = at(i === 14 ? 130 : 15);
      row.work_history.push({ event: 'Resolved', at: row.resolved_at, remarks: 'Work completed and site inspected.' });
      if (stage === 'disputed') {
        row.is_false_resolution = true;
        row.work_history.push({ event: 'Resolution disputed', at: at(20), remarks: 'The cover still moves when stepped on.' });
      } else if (age > 48) row.feedback_rating = 3 + i % 3;
    }
    return row;
  });
}

export function createSandbox(initialRole) {
  const rows = seed();
  const photos = new Map();
  let team = departments[0];
  let next = 1025;
  let role = Object.hasOwn(roles, initialRole) ? initialRole : 'citizen';
  const current = () => role === 'department' ? team : accounts[role];
  const visible = row => role === 'citizen' ? row.created_by === current().id :
    role !== 'department' || row.assigned_to === team.id;

  function handle({ method, url, data }) {
    const route = method + ' ' + url;
    const body = typeof data === 'string' ? JSON.parse(data) : data;
    const now = new Date().toISOString();
    const blocked = () => { throw new Error('Unavailable in demo'); };
    if (route === 'get /issues' && role === 'citizen') return rows.filter(visible);
    if (route === 'post /issues' && role === 'citizen') {
      const id = 'PE-' + next++;
      const { title, category, priority, description, address, latitude, longitude, image } = Object.fromEntries(body);
      const row = report(id, { title, category, priority, description, address,
        latitude: Number(latitude), longitude: Number(longitude) }, current(), Date.now());
      if (image?.size) {
        row.image_url = '/issues/' + id + '/photo';
        photos.set(row.image_url, image);
      }
      rows.unshift(row);
      return row;
    }
    if (role === 'admin') {
      if (route === 'get /admin/issues') return rows;
      if (route === 'get /admin/users') return [...citizens, ...departments, accounts.admin, accounts.senior_authority];
      if (route === 'get /admin/departments') return departments;
    }
    if (role === 'department' && route === 'get /department/issues') return rows.filter(visible);
    if (role === 'senior_authority') {
      if (route === 'get /escalation/overview') return { issues: rows, departments };
      if (route === 'post /escalation/auto-escalate') {
        let count = 0;
        for (const row of rows) {
          if (body.ids.includes(row.id) && row.status === 'IN_PROGRESS' && row.deadline_at < now && !row.escalated_at) {
            row.escalated_at = now;
            count++;
          }
        }
        return { count };
      }
    }
    const match = url.match(/^\/(?:(admin|department|escalation)\/)?issues\/([\w-]+)(?:\/([\w-]+))?$/);
    if (!match) return blocked();
    const [, scope, id, action] = match;
    const row = rows.find(r => r.id === id && visible(r));
    if (!row || (scope && role !== (scope === 'escalation' ? 'senior_authority' : scope))) return blocked();
    if (method === 'get') {
      if (!scope && !action) return row;
      if (scope === 'admin' && action === 'duplicates') return {
        duplicates: rows.filter(r => r !== row && r.category === row.category &&
          Math.hypot(r.latitude - row.latitude, (r.longitude - row.longitude) * Math.cos(row.latitude * Math.PI / 180)) < .0045),
      };
      if (action === 'photo') return photos.get(scope ? 'repair-' + id : url) || blocked();
      return blocked();
    }
    function change(event, fields, remarks) {
      row.work_history.push({ event, at: now, remarks });
      return Object.assign(row, fields);
    }
    if (method === 'post' && !scope) {
      if (action === 'upvote') {
        row.user_has_upvoted = !row.user_has_upvoted;
        row.upvotes += row.user_has_upvoted ? 1 : -1;
        return row;
      }
      if (role !== 'citizen' || row.status !== 'RESOLVED' || row.is_false_resolution || row.feedback_rating) return blocked();
      if (action === 'feedback') return change('Feedback received', { feedback_rating: body.rating, feedback_text: body.text });
      if (action === 'flag-false') return change('Resolution disputed', { is_false_resolution: true });
    }
    if (method !== 'put') return blocked();
    if (scope === 'admin') {
      if (row.status === 'PENDING' && action === 'verify') return change('Verified', { status: 'VERIFIED' });
      if (row.status === 'PENDING' && action === 'reject') return change('Rejected', { status: 'REJECTED', is_rejected: true });
      if (row.status === 'VERIFIED' && action === 'assign') {
        team = departments.find(d => d.id === body.assigned_to) || blocked();
        return change('Assigned', { status: 'IN_PROGRESS', assigned_to: team.id, assignee: team }, team.name);
      }
    }
    if (scope === 'department' && row.status === 'IN_PROGRESS') {
      if (action === 'start' && !row.work_started_at) return change('Work started', { work_started_at: now });
      if (action === 'escalate' && !row.escalated_at) return change('Escalated', { escalated_at: now });
      if (action === 'resolve') {
        const image = body.get('image');
        if (image?.size) photos.set('repair-' + id, image);
        return change('Resolved', { status: 'RESOLVED', resolved_at: now, has_repair_photo: !!image?.size }, body.get('remarks'));
      }
    }
    if (scope === 'escalation') {
      if (action === 'reopen' && row.is_false_resolution) return change('Reopened', {
        status: 'IN_PROGRESS', work_started_at: null, resolved_at: null, is_false_resolution: false, escalated_at: null,
      }, body.remarks);
      if (action === 'intervene') return change('Reviewed', { status: 'RESOLVED', resolved_at: now, is_false_resolution: false, escalated_at: null }, body.remarks);
    }
    return blocked();
  }
  return {
    get user() { return { ...current(), email: current().id + '@example.invalid' }; },
    switchRole(nextRole) { if (Object.hasOwn(roles, nextRole)) role = nextRole; },
    async request(config) {
      const result = handle(config);
      const { skip = 0, limit = 100 } = config.params || {};
      return { config, status: 200, statusText: 'OK', headers: {},
        data: structuredClone(Array.isArray(result) ? result.slice(skip, skip + limit) : result) };
    },
  };
}

export const sandbox = createSandbox(new URLSearchParams(globalThis.location?.search).get('role'));
export const demoRequest = sandbox.request;
