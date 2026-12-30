import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { averageResolution } from '../utils/admin';
import { queueFor } from '../utils/department';
import { Trend } from './Analytics';
import { Empty } from './AdminViews';

export default function DepartmentPerformance({ issues, now }) {
  if (!issues.length) return <Empty title="No assignments yet" text="Performance metrics will appear after your first assignment." />;
  const resolved = queueFor(issues, 'resolved', now);
  const percent = (resolved.length * 100 / issues.length).toLocaleString(undefined, { maximumFractionDigits: 1 });
  const ratings = issues.map(i => i.feedback_rating).filter(n => Number.isInteger(n) && n >= 1 && n <= 5);
  const average = averageResolution(resolved);
  return <>
    <div className="columns work-performance">
      <section className="panel pad stack">
        <h2>Assigned vs resolved</h2>
        <strong>{percent}% resolved</strong>
        <p>{resolved.length} of {issues.length} assignments resolved. Disputed resolutions are excluded from completions.</p>
        <ResponsiveContainer width="100%" height={145}>
          <BarChart layout="vertical" data={[{ name: 'Assigned', count: issues.length, fill: '#1659B7' },
            { name: 'Resolved', count: resolved.length, fill: '#0F766E' }]}>
            <CartesianGrid horizontal={false} stroke="#e1eaf4" />
            <XAxis type="number" allowDecimals={false} />
            <YAxis type="category" dataKey="name" width={73} fontSize={13} />
            <Tooltip /><Bar dataKey="count" name="Reports" maxBarSize={28} radius={[0,5,5,0]} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
        <h3>Average resolution time</h3>
        <strong>{average || 'Not available'}</strong>
        <p>From submission to resolution, where both dates are recorded.</p>
      </section>
      <section className="panel pad stack">
        <h2>Citizen feedback</h2>
        {ratings.length ? <>
          <strong>{(ratings.reduce((a, b) => a + b, 0) / ratings.length).toFixed(1)} / 5</strong>
          <p>Ratings received · {ratings.length}</p>
          {[5,4,3,2,1].map(score => {
            const count = ratings.filter(n => n === score).length;
            return <div className="work-rating" key={score}><span>{score} ★</span>
              <meter aria-label={score + ' stars'} max={ratings.length} value={count} /><span>{count}</span></div>;
          })}
        </> : <Empty title="No ratings yet" text="Citizen ratings will appear after feedback is submitted." />}
      </section>
    </div>
    <Trend issues={issues} now={now} />
  </>;
}
