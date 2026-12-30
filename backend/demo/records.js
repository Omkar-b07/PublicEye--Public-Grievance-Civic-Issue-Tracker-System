import { pending, working, finished, rejected, services } from './scenarios.js';
import { reportId } from './local.js';
import { reportFields } from '../utils/issueAccess.js';
import { slaTarget } from '../utils/sla.js';

const hour = 3600000;
const reviews = {
  2: [4, 'The depot exit is smooth again. The diversion needed clearer signs.'],
  3: [5, 'No more dripping when I parked my cycle this morning.'],
  4: [3, 'The path is clean. A second bin would help on weekends.'],
  5: [5, 'The cover stays firmly in place when buses pass.'],
  6: [4, 'The jogging path is open again. Thank you.'],
  7: [2, 'The leak stopped but it took several visits to finish the road.'],
  8: [4, 'The lamps now come on at dusk.'],
  10: [5, 'The backrest feels sturdy again.'],
  11: [3, 'The basin drains now but the area still needs cleaning.'],
  12: [1, 'The waste was finally removed after several missed pickups. The smell lingered.'],
  13: [5, 'The handrail no longer moves.'],
  14: [4, 'Much easier to see the crossing at night.'],
  15: [5, 'Both lights stayed steady on our evening walk.'],
  17: [3, 'The tap works but the new handle is stiff.'],
};

export function records(anchor) {
  const now = new Date(anchor);
  const result = [];
  for (const [group, rows, primary] of [
    ['pending', pending, [0,2,5]], ['working', working, [0,1,3,9,12]],
    ['finished', finished, [0,1,2,7,12]], ['rejected', rejected, [0]],
  ]) rows.forEach((row, i) => {
    const [key, priority, address, latitude, longitude, title, description, outcome, art] = row.split('|');
    let age = 1 + i * 2;
    if (group === 'working') age = [6,36,25,41,57,9,131,18,84,155,48,29,210,53,11,92,40,10][i];
    if (group === 'rejected') age = (12 + i * 34) * 24;
    let created_at = new Date(now - age * hour);
    if (group === 'finished') {
      const offset = i % 6;
      const day = offset ? 2 + (i * 7) % 21 : Math.max(1, now.getUTCDate() - 10 - i / 6);
      created_at = new Date(Math.min(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - offset, day, 4 + i % 9),
        now - (8 + i / 6) * 24 * hour));
    }
    const at = hours => new Date(+created_at + hours * hour);
    const issue = {
      ...reportFields({ title, description, category: services[key], priority, address, latitude, longitude }),
      _id: reportId(group + i), created_at, status: 'PENDING',
      created_by: 'demo-citizen' + (primary.includes(i) ? 0 : 1 + result.length % 9),
      image_url: art ? '/static/uploads/demo-' + art + '.webp' : null,
      has_repair_photo: art === 'track', work_history: [],
    };
    result.push(issue);
    const log = (event, time, remarks) => {
      issue.work_history.push({ event, at: time, remarks });
      return time;
    };
    log('Submitted', created_at, art ? 'Illustrative photo only. This fictional report does not depict the actual site.' : undefined);
    if (group === 'pending') return;
    if (group === 'rejected') {
      issue.status = 'REJECTED';
      issue.is_rejected = true;
      log('Rejected by administrator', at(5 + i), outcome);
      return;
    }
    issue.status = 'IN_PROGRESS';
    issue.assigned_to = 'demo-' + key;
    issue.is_verified = true;
    log('Verified', at(1 + i % 3 * 0.4));
    log('Assigned to department', at(3 + i % 2), services[key]);
    if (group === 'finished' || ![0,5,7,14,17].includes(i)) {
      issue.work_started_at = log('Work started', at(5 + i % 4));
    }
    const reopened = group === 'working' && [9,12].includes(i);
    const duration = reopened ? 17 : [46,15,31,26,41,11,19,62,39,56,94,44,53,16,103,27,18,76][i];
    const escalation = new Date(+slaTarget(issue) + hour);
    if (group === 'finished' ? escalation < at(duration) : [1,3,6,8].includes(i)) {
      issue.escalated_at = log('Automatically escalated', escalation);
    }
    if (group !== 'finished' && !reopened) return;
    issue.status = 'RESOLVED';
    issue.resolved_at = log('Work resolved', at(duration), outcome);
    if (reopened || [1,9].includes(i)) {
      const reason = reopened ? (i === 9 ? 'Both lamps went dark again.' : 'The patch settled after rain.')
        : (i === 1 ? 'The entrance was dark again last night.' : 'The corner tiles still rock underfoot.');
      issue.escalated_at = log('Resolution disputed', at(duration + 6), reason);
      issue.is_false_resolution = !reopened;
      if (reopened) {
        log('Reopened for department repair', at(30), 'Repeat fault confirmed. Inspect the underlying cause and repair again.');
        Object.assign(issue, { status: 'IN_PROGRESS', resolved_at: null, escalated_at: null, work_started_at: null });
        if (i === 12) issue.work_started_at = log('Work started', at(39));
      }
    } else if (reviews[i]) {
      [issue.feedback_rating, issue.feedback_text] = reviews[i];
      log('Citizen feedback', at(duration + 18), issue.feedback_text);
    }
  });
  return result;
}
