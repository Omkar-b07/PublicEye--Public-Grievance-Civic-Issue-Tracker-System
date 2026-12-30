import { createElement, lazy, Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Activity, AlertTriangle, ArrowDown, ArrowUp, ArrowUpRight, CheckCircle, ClipboardList,
  Clock3, Download, Flag, RefreshCw } from 'lucide-react';
import { fetchAuthority } from '../api/issuesApi';
import { Empty, Skeleton } from '../components/AdminViews';
import AuthorityReview from '../components/AuthorityReview';
import { PageHeader } from '../components/UI';
import { useReports } from '../utils/reports';
import { analyticsCSV, breakdown, filterError, filterRows, performanceByTeam, queues, reviewable,
  summarize, teamColumns, teamCSV } from '../utils/authority';
import './admin.css';
import './department.css';
import './authority.css';

const Charts = lazy(() => import('../components/AuthorityCharts'));
const pages = {
  overview: 'Senior authority', performance: 'Department Performance', escalated: 'Escalated Complaints',
  overdue: 'Overdue Complaints', disputed: 'Disputed Complaints', analytics: 'Analytics', reports: 'Reports and Export',
};
const metrics = [
  ['total', 'Total complaints', ClipboardList, 'blue'], ['active', 'Active complaints', Activity, 'sky'],
  ['resolved', 'Resolved complaints', CheckCircle, 'teal'], ['overdue', 'Overdue complaints', Clock3, 'amber'],
  ['escalated', 'Escalated complaints', AlertTriangle, 'rose'], ['disputed', 'Disputed complaints', Flag, 'rose'],
];
const blank = { department: '', from: '', to: '' };
const number = value => value == null ? '—' : value.toLocaleString(undefined, { maximumFractionDigits: 2 });

function download(name, text) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'PublicEye-' + name + '.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

function TeamTable({ teams, open }) {
  const [sort, setSort] = useState({ key: 'total', direction: -1 });
  const ordered = [...teams].sort((a, b) => {
    const x = a[sort.key], y = b[sort.key];
    if (x == null || y == null) return Number(x == null) - Number(y == null);
    return sort.direction * (typeof x === 'string' ? x.localeCompare(y) : x - y);
  });
  if (!teams.length) return <Empty title="No departments" text="Registered departments will appear here." />;
  return <section className="panel admin-list">
    <div className="admin-list-title row between wrap"><h2>Department results</h2>
      <button className="btn" onClick={() => download('departments', teamCSV(ordered))}><Download size={16} />Department CSV</button>
    </div>
    <div className="authority-table" role="region" tabIndex={0} aria-label="Scrollable department results">
      <table>
        <thead><tr>{Object.entries(teamColumns).map(([key, title]) =>
          <th key={key} scope="col" aria-sort={sort.key === key ? (sort.direction === 1 ? 'ascending' : 'descending') : undefined}>
            <button onClick={() => setSort({ key, direction: sort.key === key ? -sort.direction : 1 })}>
              {title}{sort.key === key && (sort.direction === 1 ? <ArrowUp size={14} /> : <ArrowDown size={14} />)}
            </button>
          </th>)}</tr></thead>
        <tbody>{ordered.map(team => <tr key={team.id}>
          <th scope="row"><button className="link" onClick={() => open(team.id)}>{team.name}</button></th>
          {Object.keys(teamColumns).slice(1).map(key => <td key={key} data-label={teamColumns[key]}>{number(team[key])}</td>)}
        </tr>)}</tbody>
      </table>
    </div>
  </section>;
}

function Summary({ stats }) {
  return <dl className="authority-summary panel">
    {[
      ['Average resolution', stats.hours == null ? '—' : number(stats.hours) + ' hr', 'Submission to final resolution'],
      ['SLA compliance', stats.compliance == null ? '—' : number(stats.compliance) + '%', stats.measured ? stats.onTime + ' of ' + stats.measured + ' measured on time' : 'No measured resolutions'],
      ['Citizen satisfaction', stats.rating == null ? '—' : number(stats.rating) + ' / 5', stats.ratings + ' ratings'],
    ].map(([title, value, detail]) => <div key={title}><dt>{title}</dt><dd>{value}</dd><small>{detail}</small></div>)}
  </dl>;
}

function Dashboard({ data, view, params, navigate, refresh, filters, setFilters }) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);
  const departments = new Map(data.departments.map(t => [t.id, t.name]));
  for (const i of data.issues) {
    if (i.assigned_to && !departments.has(i.assigned_to)) departments.set(i.assigned_to, 'Former department · ' + i.assigned_to.slice(0, 8));
  }
  const teams = Array.from(departments, ([id, name]) => ({ id, name }));
  const error = filterError(filters, teams);
  const rows = error ? [] : filterRows(data.issues, filters);
  const stats = summarize(rows, now);
  const results = performanceByTeam(rows, teams.filter(t => !filters.department || t.id === filters.department), now);
  const groups = breakdown(rows);
  const overview = view === 'overview';
  const reportKey = params.get('queue');
  const queue = Object.hasOwn(queues, view) ? view : view === 'reports' && Object.hasOwn(queues, reportKey) ? reportKey : 'total';
  const list = rows.filter(i => overview ? reviewable(i, now) : queues[queue](i, now));
  const openTeam = department => {
    setFilters({ ...filters, department });
    navigate({ view: 'reports' });
  };
  const set = key => e => setFilters({ ...filters, [key]: e.target.value });
  return <>
    <section aria-label="Reporting filters" className="panel authority-filters">
      <label>Department<select aria-label="Department" value={filters.department} onChange={set('department')}>
        <option value="">All departments</option>
        {teams.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
      </select></label>
      <label>Submitted from (UTC)<input type="date" value={filters.from} max={filters.to} onChange={set('from')} /></label>
      <label>Through (UTC)<input type="date" value={filters.to} min={filters.from} onChange={set('to')} /></label>
      <button className="btn" disabled={!Object.values(filters).some(Boolean)} onClick={() => setFilters(blank)}>Clear filters</button>
    </section>
    {error ? <p role="alert" className="error">{error}</p> : <>
      {overview && <section aria-label="Complaint totals" className="admin-metrics authority-metrics">
        {metrics.map(([key, title, icon, color]) => <button key={key} className="panel"
          onClick={() => navigate(Object.hasOwn(pages, key) ? { view: key } : { view: 'reports', queue: key })}>
          <span className={'symbol ' + color}>{createElement(icon, { size: 20 })}</span>
          <ArrowUpRight size={17} className="metric-arrow" />
          <strong>{number(stats[key])}</strong><span>{title}</span>
        </button>)}
      </section>}
      {(overview || view === 'analytics') && (rows.length ? <>
        <Summary stats={stats} />
        <Suspense fallback={<Skeleton />}><Charts groups={groups} teams={results} overview={overview} /></Suspense>
      </> : !overview && <Empty title="No data to analyse" text="No complaints match these filters." />)}
      {(view === 'reports' || view === 'analytics') && <div className="row wrap between">
        <p>Export scope · {rows.length} {rows.length === 1 ? 'complaint' : 'complaints'} matching the date and department filters.</p>
        <div className="row wrap">
          <button className="btn" disabled={!rows.length} onClick={() => download('analytics', analyticsCSV(stats, groups))}>
            <Download size={16} />Analytics CSV</button>
          {view === 'reports' && <button className="btn" disabled={!results.length} onClick={() => download('departments', teamCSV(results))}>
            <Download size={16} />Department CSV</button>}
        </div>
      </div>}
      {view === 'performance' || view === 'analytics' ? <TeamTable teams={results} open={openTeam} /> :
        <AuthorityReview key={[view, queue, ...Object.values(filters)].join('|')} rows={list} names={departments}
          title={overview ? 'Needs review' : metrics.find(([key]) => key === queue)[1]} now={now} refresh={refresh}
          allowEscalation={overview || view === 'overdue'} />}
    </>}
  </>;
}

export default function SeniorAuthority() {
  const [filters, setFilters] = useState(blank);
  const [params, navigate] = useSearchParams();
  const view = Object.hasOwn(pages, params.get('view')) ? params.get('view') : 'overview';
  const resource = useReports(fetchAuthority);
  return <>
    <PageHeader title={pages[view]} subtitle="Monitor service delivery and review complaints that need attention.">
      <button className="btn" onClick={resource.reload} disabled={resource.loading}><RefreshCw size={16} />Refresh</button>
    </PageHeader>
    {resource.loading ? <Skeleton /> : resource.error ?
      <Empty title="Couldn’t load reports" text="Check your connection and refresh to try again." /> :
      <Dashboard filters={filters} setFilters={setFilters} data={resource.data} view={view} params={params} navigate={navigate} refresh={resource.reload} />}
  </>;
}
