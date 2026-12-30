import ReportPhoto from './ReportPhoto';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ChevronLeft, ChevronRight, Copy, ExternalLink, Flag, ImageOff, Inbox, MapPin, Search } from 'lucide-react';
import { allPages, fetchAdminUsers } from '../api/issuesApi';
import { date, deadline, label, matches, photo, useReports } from '../utils/reports';
import { overdue } from '../utils/admin';
import { roles } from '../utils/roles';
import { Dialog, Filters } from './UI';
import StatusBadge from './StatusBadge';

const loadUsers = () => allPages(fetchAdminUsers);

export function Skeleton() {
  return <section className="admin-loading panel pad stack" role="status">
    <span className="sr-only">Loading dashboard…</span><i /><i /><i /><i />
  </section>;
}

export function Empty({ title, text, children }) {
  return <div className="state admin-empty"><Inbox size={36} /><h2>{title}</h2><p>{text}</p>{children}</div>;
}

export function Pages({ items, children }) {
  const [index, setIndex] = useState(0);
  const size = 10;
  const last = Math.ceil(items.length / size) - 1;
  const page = Math.max(0, Math.min(last, index));
  const start = page * size;
  return <>
    {children(items.slice(start, start + size))}
    {last > 0 && <div className="row between admin-pages">
      <span aria-live="polite">{start + 1}–{Math.min(start + size, items.length)} of {items.length}</span>
      <div className="row">
        <button className="btn" aria-label="Previous page" disabled={!page} onClick={() => setIndex(page - 1)}><ChevronLeft size={18} /></button>
        <button className="btn" aria-label="Next page" disabled={page === last} onClick={() => setIndex(page + 1)}><ChevronRight size={18} /></button>
      </div>
    </div>}
  </>;
}

export function Thumbnail({ issue }) {
  const [failed, setFailed] = useState(false);
  const url = photo(issue);
  return url && !failed ? <ReportPhoto src={url} alt={'Attachment for ' + issue.title} loading="lazy" onError={() => setFailed(true)} />
    : <span className="no-image" role="img" aria-label={failed ? 'Image unavailable' : 'No attachment'}><ImageOff size={19} /></span>;
}

export function ReportLocation({ issue }) {
  const { latitude, longitude } = issue;
  const address = issue.address?.trim();
  const valid = Number.isFinite(latitude) && Number.isFinite(longitude) &&
    Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180;
  if (!valid) return <p><MapPin size={13} /> {address || 'Location unavailable'}</p>;
  const url = 'https://www.openstreetmap.org/?mlat=' + latitude + '&mlon=' + longitude +
    '#map=18/' + latitude + '/' + longitude;
  return <p className="admin-location">
    <MapPin size={13} /> {address || latitude.toFixed(5) + ', ' + longitude.toFixed(5)}{' '}
    <a className="link" href={url} target="_blank" rel="noopener noreferrer" aria-label="View on OpenStreetMap (opens in new tab)">
      Map <ExternalLink size={12} />
    </a>
  </p>;
}

export function Reference({ id }) {
  const [manual, setManual] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(id);
      toast.success('Full report ID copied');
    } catch {
      setManual(true);
    }
  }
  return <div className="admin-reference">
    <span title={id}>#{id.slice(0, 8)}</span>
    <button type="button" title="Copy full report ID" aria-label="Copy full report ID" onClick={copy}><Copy size={14} /></button>
    {manual && <Dialog title="Copy report ID" close={() => setManual(false)}>
      <label>Full report ID<input readOnly value={id} onFocus={e => e.target.select()} /></label>
    </Dialog>}
  </div>;
}

function Report({ issue, actions, now }) {
  return <article className="admin-record">
    <div className="admin-summary">
      <Thumbnail issue={issue} />
      <div>
        <small>{issue.category}</small>
        <h3><Link to={'/issue/' + issue.id}>{issue.title}</Link></h3>
        <ReportLocation issue={issue} />
        <Reference id={issue.id} />
      </div>
    </div>
    <div className="admin-field"><small>Submitted</small>{date(issue.created_at)}
      <small>Department</small>{issue.assignee?.name || (issue.assigned_to ? 'Unavailable' : 'Unassigned')}
    </div>
    <div className="admin-flags">
      <StatusBadge status={issue.status} />
      <span className={'admin-priority ' + issue.priority}><Flag size={13} />{label(issue.priority)} priority</span>
      {issue.status === 'IN_PROGRESS' && !issue.resolved_at &&
        <small className={overdue(issue, now) ? 'danger' : ''}>{deadline(issue, now)}</small>}
      {issue.escalated_at && <small className="danger">{issue.is_false_resolution ? 'Disputed' : 'Escalated'} · {date(issue.escalated_at)}</small>}
      {issue.resolved_at && <small>Resolved · {date(issue.resolved_at)}</small>}
    </div>
    <div className="admin-actions">{actions(issue)}</div>
  </article>;
}

export function ReportList({ issues, view, actions, now }) {
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const [priority, setPriority] = useState('');
  const [category, setCategory] = useState('');
  const fixed = view === 'pending' || view === 'departments';
  const status = view === 'pending' ? 'PENDING' : view === 'departments' ? 'VERIFIED' : params.get('status') || '';
  const late = params.get('overdue') === '1';
  const person = params.get('person');
  const team = params.get('team');
  const filtered = issues.filter(issue =>
    (!priority || issue.priority === priority) && (!category || issue.category === category) &&
    (!late || overdue(issue, now)) && (!team || issue.assigned_to === team) &&
    (!person || issue.created_by === person) && (!status || issue.status === status) &&
    (matches(issue, search) || [issue.id, '#' + issue.id, issue.assignee?.name, issue.creator?.name]
      .some(v => v?.toLowerCase().includes(search.trim().toLowerCase()))));
  const categories = [...new Set(issues.map(i => i.category))].sort();
  const title = late ? 'Overdue reports' : team ? 'Department reports' : person ? 'Reports by user' :
    view === 'departments' ? 'Ready to assign' : view === 'overview' ? 'Latest reports' : 'Reports';
  const hasFilters = search || priority || category || late || team || person || (!fixed && status);
  function clear() {
    setSearch(''); setPriority(''); setCategory('');
    setParams(view === 'overview' ? {} : { view }, { replace: true });
  }
  return <section className="panel admin-list">
    <div className="row between wrap admin-list-title">
      <h2>{title} <span>{filtered.length}</span></h2>
      {hasFilters && <button className="link" onClick={clear}>Clear filters</button>}
    </div>
    {!!issues.length && <Filters search={search} onSearch={setSearch} status={status}
      onStatus={fixed || late ? undefined : value => {
        if (value) params.set('status', value);
        else params.delete('status');
        setParams(params, { replace: true });
      }}>
      <select aria-label="Filter by category" value={category} onChange={e => setCategory(e.target.value)}>
        <option value="">All categories</option>
        {categories.map(c => <option key={c}>{c}</option>)}
      </select>
      <select aria-label="Filter by priority" value={priority} onChange={e => setPriority(e.target.value)}>
        <option value="">All priorities</option>
        {['HIGH', 'MEDIUM', 'LOW'].map(p => <option key={p} value={p}>{label(p)}</option>)}
      </select>
    </Filters>}
    {filtered.length ? <Pages items={filtered} key={JSON.stringify([search, category, priority, status])}>
      {rows => <>
        <div className="admin-record admin-head" aria-hidden="true"><span>Complaint</span><span>Details</span><span>Status & priority</span><span>Actions</span></div>
        {rows.map(issue => <Report key={issue.id} issue={issue} actions={actions} now={now} />)}
      </>}
    </Pages> : <Empty title={hasFilters ? 'No matching reports' : fixed ? 'Queue clear' : 'No reports yet'}
      text={hasFilters ? 'Try another search or clear the filters.' : fixed ? 'There are no reports waiting for this step.' :
        'New citizen reports will appear here for review.'} />}
  </section>;
}

export function DepartmentTable({ teams }) {
  return <section className="panel admin-list">
    <div className="admin-list-title"><h2>Department performance</h2><p>Current assignments and average time from submission to resolution.</p></div>
    {teams.length ? <Pages items={teams}>{rows => <div className="team-grid">
      {rows.map(team => <article key={team.id}>
        <h3>{team.total ? <Link className="link" to={'/admin?view=reports&team=' + encodeURIComponent(team.id)}>{team.name}</Link> : team.name}</h3>
        <dl>{[['Assigned', team.total], ['In progress', team.active], ['Overdue', team.late], ['Resolved', team.resolved],
          ['Avg. time', team.average || '—']].map(([key, value]) => <div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}</dl>
      </article>)}
    </div>}</Pages> : <Empty title="No departments available" text="Department accounts will appear here once registered." />}
  </section>;
}

export function UserDirectory({ issues }) {
  const users = useReports(loadUsers);
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('');
  if (users.loading) return <Skeleton />;
  if (users.error) return <Empty title="Directory unavailable"><button className="btn" onClick={users.reload}>Retry</button></Empty>;
  const results = users.data.filter(u => (!role || u.role === role) &&
    [u.name, u.id].some(s => s.toLowerCase().includes(search.trim().toLowerCase())));
  const activity = new Map();
  for (const issue of issues) {
    for (const id of [issue.created_by, issue.assigned_to]) if (id) activity.set(id, (activity.get(id) || 0) + 1);
  }
  return <section className="panel admin-list">
    <div className="admin-list-title"><h2>Account directory <span>{results.length}</span></h2></div>
    <div className="filters">
      <label className="search"><Search size={18} /><input type="search" value={search} aria-label="Search users"
        placeholder="Search name or account ID" onChange={e => setSearch(e.target.value)} /></label>
      <select aria-label="Filter by role" value={role} onChange={e => setRole(e.target.value)}>
        <option value="">All roles</option>
        {Object.entries(roles).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
      </select>
    </div>
    {results.length ? <Pages key={role + search} items={results}>{rows => rows.map(u =>
      <article key={u.id} className="admin-person">
        <div><h3>{u.name}</h3><small className="record-id">ID {u.id}</small></div>
        <span>{roles[u.role]}</span><small>{u.created_at && 'Joined ' + date(u.created_at)}</small>
        {activity.has(u.id) && <Link className="link" to={'/admin?view=reports&' + (u.role === 'department' ? 'team=' : 'person=') + encodeURIComponent(u.id)}>
          View reports ({activity.get(u.id)})</Link>}
      </article>)}</Pages> : <Empty title="No matching users" text="Try a different name or role." />}
  </section>;
}
