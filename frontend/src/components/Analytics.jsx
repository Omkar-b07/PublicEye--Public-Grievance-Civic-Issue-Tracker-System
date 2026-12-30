import { DepartmentTable } from './AdminViews';
import { averageResolution } from '../utils/admin';
import { ResponsiveContainer, BarChart, Bar, CartesianGrid, XAxis, YAxis, PieChart, Pie, Cell, Tooltip } from 'recharts';
import { label } from '../utils/reports';

const colors = ['#1659B7', '#0F766E', '#CF7B16', '#558BBA', '#12304A', '#B24044', '#5B8676'];

function breakdown(issues, getName) {
  const counts = new Map();
  for (const issue of issues) {
    const key = getName(issue);
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  return Array.from(counts, ([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
}

function Chart({ title, data, bars }) {
  return <section className="panel stack pad">
    <h2>{title}</h2>
    <div className="chart">
      {!bars && <PieChart width={158} height={158}>
        <Pie data={data} nameKey="name" dataKey="value" outerRadius={76} innerRadius={51} isAnimationActive={false}>
          {data.map((item, i) => <Cell key={item.name} fill={colors[i % colors.length]} />)}
        </Pie>
        <Tooltip />
      </PieChart>}
      <ul>{data.map(({ name, value }, index) => <li key={name}>
        <div className="row">
          {!bars && <i style={{ background: colors[index % colors.length] }} />}
          <span>{name}</span><strong>{value}</strong>
        </div>
        {bars && <meter aria-label={name} min={0} max={data[0].value} value={value} />}
      </li>)}</ul>
    </div>
  </section>;
}

export function Trend({ issues, now }) {
  const months = Array.from({ length: 12 }, (_, index) => {
    const month = new Date(now.getFullYear(), now.getMonth() + index - 11, 1);
    return { name: month.toLocaleDateString('en-GB', { month: 'short', year: '2-digit' }), reports: 0 };
  });
  for (const issue of issues) {
    if (!issue.created_at) continue;
    const date = new Date(issue.created_at);
    const index = 11 + (date.getFullYear() - now.getFullYear()) * 12 + date.getMonth() - now.getMonth();
    if (months[index]) months[index].reports++;
  }
  return <section className="panel pad stack">
    <h2>Monthly submissions</h2>
    <p>Last 12 months including this month to date</p>
    <ResponsiveContainer width="100%" height={215}>
      <BarChart data={months} margin={{ left: -25, right: 8 }}>
        <CartesianGrid vertical={false} stroke="#e4ecf5" />
        <XAxis dataKey="name" tick={{ fontSize: 12 }} tickLine={false} minTickGap={16} />
        <YAxis allowDecimals={false} tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
        <Tooltip />
        <Bar dataKey="reports" name="Reports" fill="#1659B7" radius={[6,6,0,0]} maxBarSize={44} isAnimationActive={false} />
      </BarChart>
    </ResponsiveContainer>
    <details><summary>Monthly figures</summary>
      {months.map(month => <p key={month.name}>{month.name} · {month.reports}</p>)}
    </details>
  </section>;
}

export default function Analytics({ issues, teams, now }) {
  const average = averageResolution(issues);
  return <>
    <h2>Analytics · {issues.length} {issues.length === 1 ? 'report' : 'reports'}</h2>
    <div className="admin-average panel pad">
      <h3>Average resolution time</h3>
      <strong>{average || 'Not available'}</strong>
      <p>Based on resolved reports with valid submission and resolution times.</p>
    </div>
    <Trend issues={issues} now={now} />
    <div className="columns">
      <Chart title="Status" data={breakdown(issues, i => label(i.status))} />
      <Chart title="Priority" data={breakdown(issues, i => label(i.priority))} />
      <Chart title="Categories" bars data={breakdown(issues, i => i.category)} />
      <Chart title="Top 10 locations" bars data={breakdown(issues, i => i.address?.split(',')[0].trim() || 'Address unavailable').slice(0, 10)} />
    </div>
    <DepartmentTable teams={teams} />
  </>;
}
