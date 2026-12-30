import { createElement, lazy, Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AlertTriangle, CircleCheck, ClipboardList, RefreshCw, TimerOff, Wrench } from 'lucide-react';
import toast from 'react-hot-toast';
import { fetchDepartmentIssues } from '../api/issuesApi';
import { Filters, PageHeader } from '../components/UI';
import { Empty, Pages, Skeleton } from '../components/AdminViews';
import DepartmentWork from '../components/DepartmentWork';
import { useAuth } from '../context/AuthContext';
import { matches, useReports } from '../utils/reports';
import { phase, queueFor, sortReports } from '../utils/department';
import './admin.css';
import './department.css';

const Performance = lazy(() => import('../components/DepartmentPerformance'));
const views = [
  ['assigned', 'Assigned', 'Assigned Reports', ClipboardList, 'blue'],
  ['working', 'In Progress', 'Work in Progress', Wrench, 'sky'],
  ['resolved', 'Resolved', 'Resolved Reports', CircleCheck, 'teal'],
  ['overdue', 'Overdue', 'Overdue Reports', TimerOff, 'rose'],
  ['escalated', 'Escalated', 'Escalated Reports', AlertTriangle, 'amber'],
];

function WorkList({ issues, view, now, update }) {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [priority, setPriority] = useState('');
  const [from, setFrom] = useState('');
  const [until, setUntil] = useState('');
  const [sort, setSort] = useState('newest');
  const filters = [search, status, priority, from, until];
  const filtered = sortReports(issues.filter(i =>
    (matches(i, search) || ('#' + i.id).toLowerCase().includes(search.trim().toLowerCase())) &&
    (!priority || priority === i.priority) && (!status || status === phase(i)) &&
    (!from || Date.parse(i.created_at) >= Date.parse(from + 'T00:00:00')) &&
    (!until || Date.parse(i.created_at) <= Date.parse(until + 'T23:59:59.999'))), sort);
  function clear() {
    setSearch(''); setStatus(''); setPriority(''); setFrom(''); setUntil(''); setSort('newest');
  }
  return <section className="panel admin-list work-list">
    <div className="admin-list-title row between wrap">
      <h2>{view === 'overview' ? 'Department assignments' : 'Reports'} <span>{filtered.length}</span></h2>
      {(filters.some(Boolean) || sort !== 'newest') && <button className="link" onClick={clear}>Clear filters</button>}
    </div>
    {!!issues.length && <Filters search={search} onSearch={setSearch}>
      <select aria-label="Filter by status" value={status} onChange={e => setStatus(e.target.value)}>
        <option value="">All statuses</option>
        {[...new Set([...issues.map(phase), status].filter(Boolean))].sort().map(value => <option key={value}>{value}</option>)}
      </select>
      <select aria-label="Filter by priority" value={priority} onChange={e => setPriority(e.target.value)}>
        <option value="">All priorities</option>
        <option value="HIGH">High</option><option value="MEDIUM">Medium</option><option value="LOW">Low</option>
      </select>
      <select aria-label="Sort reports" value={sort} onChange={e => setSort(e.target.value)}>
        <option value="newest">Newest first</option><option value="oldest">Oldest first</option>
        <option value="urgency">Most urgent</option><option value="deadline">Earliest deadline</option>
      </select>
      <div className="work-dates">
        <label>Submitted from<input type="date" value={from} max={until} onChange={e => setFrom(e.target.value)} /></label>
        <label>Through<input type="date" value={until} min={from} onChange={e => setUntil(e.target.value)} /></label>
      </div>
    </Filters>}
    {from && until && from > until ? <p className="pad error" role="alert">Choose an end date on or after the start date.</p> :
      filtered.length ? <Pages items={filtered} key={JSON.stringify([...filters, sort])}>
        {rows => <>
          <div className="admin-record admin-head" aria-hidden="true"><span>Complaint</span><span>Timeline</span><span>Progress</span><span>Actions</span></div>
          {rows.map(issue => <DepartmentWork issue={issue} key={issue.id} now={now} update={update} />)}
        </>}
      </Pages> : <Empty title={filters.some(Boolean) ? 'No matching reports' : 'No assignments in this view'}
        text={filters.some(Boolean) ? 'Try another search or clear the filters.' :
          ['overview', 'assigned'].includes(view) ? 'Reports assigned to your department will appear here.' : 'Open Assigned Reports to see all your work.'} />}
  </section>;
}

export default function Department() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const current = views.find(([key]) => key === params.get('view'));
  const view = params.get('view') === 'performance' ? 'performance' : current?.[0] || 'overview';
  const resource = useReports(fetchDepartmentIssues);
  const issues = resource.data || [];
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);

  async function update(operation, message) {
    resource.replace(await operation());
    setNow(new Date());
    toast.success(message);
  }

  return <>
    <PageHeader title={view === 'performance' ? 'Performance' : current?.[2] || 'Department dashboard'}
      subtitle={user.name || 'Department'}>
      <button className="btn" disabled={resource.loading} onClick={() => { setNow(new Date()); resource.reload(); }}>
        <RefreshCw size={16} />Refresh</button>
    </PageHeader>
    {resource.loading ? <Skeleton /> : resource.error ?
      <Empty title="Couldn’t load assignments" text="Check your connection and refresh to try again." /> : <>
        {view === 'overview' && <section className="admin-metrics" aria-label="Department totals">
          {views.map(([key, name, , icon, tone]) => <button className="panel" key={key} onClick={() => setParams({ view: key })}>
            <span className={'symbol ' + tone}>{createElement(icon, { size: 20 })}</span>
            <strong>{queueFor(issues, key, now).length.toLocaleString()}</strong><span>{name}</span>
          </button>)}
        </section>}
        {view === 'performance' ? <Suspense fallback={<Skeleton />}><Performance issues={issues} now={now} /></Suspense>
          : <WorkList key={view} issues={queueFor(issues, view, now)} now={now} view={view} update={update} />}
    </>}
  </>;
}
