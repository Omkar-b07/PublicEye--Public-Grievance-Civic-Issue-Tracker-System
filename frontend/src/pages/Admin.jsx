import { inDemo } from '../demo/mode';
import { createElement, lazy, Suspense, useEffect, useId, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowUpRight, Check, CircleCheck, ClipboardList, Clock3, Copy, Ellipsis, RefreshCw, TimerOff, Trash2, Wrench, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { fetchAdminIssues, verifyIssue, rejectIssue, adminDeleteIssue, checkDuplicates,
  fetchDepartments, assignIssue, allPages } from '../api/issuesApi';
import { Action, Dialog, PageHeader } from '../components/UI';
import { DepartmentTable, UserDirectory, ReportList, ReportLocation, Skeleton, Empty } from '../components/AdminViews';
import { useReports, label } from '../utils/reports';
import { overdue, workloads } from '../utils/admin';
import './admin.css';

const Analytics = lazy(() => import('../components/Analytics'));
const load = () => allPages(fetchAdminIssues);
const pages = {
  overview: ['Admin dashboard', 'Review incoming reports and track work across departments.'],
  reports: ['All Reports', 'Search, verify and assign reports to the right team.'],
  pending: ['Pending Verification', 'Check details and possible duplicates before verification.'],
  duplicates: ['Duplicate Reports', 'Choose a report to compare its description with reports within 500 metres.'],
  departments: ['Department Management', 'Review workloads and assign verified reports to departments.'],
  users: ['User Management', 'Find registered users by name, account ID or role and review their activity.'],
  analytics: ['Analytics', 'All reports across departments, including completed and rejected cases.'],
};

function MoreActions({ children }) {
  const [open, setOpen] = useState(false);
  const wrapper = useRef(null);
  const trigger = useRef(null);
  const id = useId();
  useEffect(() => {
    if (!open) return;
    const outside = event => {
      if (!wrapper.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('focusin', outside);
    };
  }, [open]);

  function close() {
    setOpen(false);
    trigger.current?.focus();
  }

  return <div className="admin-more" ref={wrapper} onKeyDown={event => {
    if (open && event.key === 'Escape') close();
  }}>
    <button type="button" className="btn" ref={trigger} aria-label="More actions"
      aria-expanded={open} aria-controls={open ? id : undefined}
      onClick={event => {
        wrapper.current.classList.toggle('below', event.currentTarget.getBoundingClientRect().top < 120);
        setOpen(!open);
      }}><Ellipsis size={18} /></button>
    {open && <div className="admin-options" role="group" aria-label="Report actions" id={id} onClick={close}>
      {children}
    </div>}
  </div>;
}

export default function Admin() {
  const [params, setParams] = useSearchParams();
  const view = Object.hasOwn(pages, params.get('view')) ? params.get('view') : 'overview';
  const [duplicates, setDuplicates] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [busy, setBusy] = useState('');
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);
  const resource = useReports(load);
  const departments = useReports(fetchDepartments);
  const issues = resource.data || [];
  const teams = ['departments', 'analytics'].includes(view) ? workloads(issues, departments.data || [], now) : [];
  const count = status => issues.filter(i => i.status === status).length;
  const metrics = [
    ['Total Reports', issues.length, ClipboardList, 'blue', {}],
    ['Pending Verification', count('PENDING'), Clock3, 'amber', { view: 'pending' }],
    ['In Progress', count('IN_PROGRESS'), Wrench, 'sky', { status: 'IN_PROGRESS' }],
    ['Resolved', count('RESOLVED'), CircleCheck, 'teal', { status: 'RESOLVED' }],
    ['Overdue', issues.filter(i => overdue(i, now)).length, TimerOff, 'rose', { overdue: '1' }],
  ];

  async function update(id, operation, message) {
    setBusy(id);
    try {
      const result = await operation();
      if (result) resource.replace(result);
      else resource.reload();
      toast.success(message);
      setConfirm(null);
    } catch { toast.error('Unable to update report. Please try again.'); }
    finally { setBusy(''); }
  }

  function actions(issue) {
    const id = issue.id;
    const checking = view === 'duplicates';
    const compare = <Action className={checking ? 'btn' : undefined} run={async () => {
      try { setDuplicates({ issue, matches: (await checkDuplicates(id)).duplicates }); }
      catch { toast.error('Duplicate check failed.'); }
    }}><Copy size={16} />Check duplicates</Action>;
    return <>
      {!checking && issue.status === 'VERIFIED' && <select aria-label={'Assign ' + issue.title} value=""
        disabled={!departments.data?.length || Boolean(busy)} onChange={e => {
          const dept = e.target.value;
          update(id, () => assignIssue(id, dept), 'Assigned to department');
        }}>
        <option value="" disabled>{busy === id ? 'Updating…' : departments.loading ? 'Loading…' :
          departments.data?.length ? 'Assign department' : 'No departments available'}</option>
        {departments.data?.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
      </select>}
      {!checking && issue.status === 'PENDING' && <>
        <Action className="btn primary" data-tip="Approve for assignment" disabled={!!busy}
          run={() => update(id, () => verifyIssue(id), 'Report verified')}><Check size={15} />Verify</Action>
        <button className="btn" data-tip="Reject report" disabled={!!busy}
          onClick={() => setConfirm({ issue, reject: true })}><X size={15} />Reject</button>
      </>}
      {checking || inDemo ? compare : <MoreActions>
        {compare}
        <button className="danger" disabled={!!busy} onClick={() => setConfirm({ issue })}>
          <Trash2 size={16} />Delete report
        </button>
      </MoreActions>}
    </>;
  }

  const [title, subtitle] = pages[view];
  return <>
    <PageHeader title={title} subtitle={subtitle}>
      {view !== 'users' && <button className="btn" disabled={resource.loading || !!busy}
        onClick={() => { resource.reload(); departments.reload(); setNow(new Date()); }}><RefreshCw size={16} />Refresh</button>}
    </PageHeader>
    {departments.error && <p role="alert">Departments unavailable. <button className="link" onClick={departments.reload}>Retry</button></p>}
    {resource.loading ? <Skeleton /> : resource.error ? <Empty title="Couldn’t load reports" text="Check your connection and refresh to try again." /> : <>
      {view === 'overview' && <section className="admin-metrics" aria-label="Report totals">
        {metrics.map(([name, value, icon, tone, target]) =>
          <button className="panel" key={name} onClick={() => setParams({ view: 'reports', ...target })}>
            <span className={'symbol ' + tone}>{createElement(icon, { size: 20 })}</span>
            <ArrowUpRight className="metric-arrow" size={17} />
            <strong>{value.toLocaleString()}</strong><span>{name}</span>
          </button>)}
      </section>}
      {departments.loading && ['analytics', 'departments'].includes(view) ? <Skeleton /> : view === 'analytics' ? (issues.length ? <Suspense fallback={<Skeleton />}>
        <Analytics issues={issues} teams={teams} now={now} />
      </Suspense> : <Empty title="No reports to analyse" text="Charts will appear after the first report is submitted." />)
        : view === 'users' ? <UserDirectory issues={issues} />
        : view === 'departments' ? <>
          <DepartmentTable teams={teams} />
          <ReportList key={view} issues={issues} view={view} now={now} actions={actions} />
        </> : <ReportList key={[view, params.get('person'), params.get('team'), params.get('overdue')].join(':')} issues={issues} view={view} now={now} actions={actions} />}
    </>}
    {duplicates && <Dialog title="Possible duplicates" close={() => setDuplicates(null)}>
      <strong>{duplicates.issue.title}</strong>
      <ReportLocation issue={duplicates.issue} />
      {duplicates.matches.length ? duplicates.matches.map(d => <div key={d.id}>
        <Link className="link" to={'/issue/' + d.id}>{d.title}</Link>
        <p>{d.category} · {label(d.status)}</p><ReportLocation issue={d} />
      </div>) : <p>No similar reports found nearby.</p>}
    </Dialog>}
    {confirm && <Dialog title={confirm.reject ? 'Reject report?' : 'Delete report?'} close={() => !busy && setConfirm(null)}>
      <strong>{confirm.issue.title}</strong>
      <p>{confirm.reject ? 'The reporter will see this as rejected. It will leave the verification queue.'
        : 'This permanently removes the report and its votes. This action cannot be undone.'}</p>
      <div className="row end">
        <button className="btn" disabled={!!busy} onClick={() => setConfirm(null)}>Cancel</button>
        <Action className="btn danger" run={() => update(confirm.issue.id, () => confirm.reject ?
          rejectIssue(confirm.issue.id) : adminDeleteIssue(confirm.issue.id), confirm.reject ? 'Report rejected' : 'Report deleted')}>
          {confirm.reject ? 'Reject report' : 'Delete permanently'}
        </Action>
      </div>
    </Dialog>}
  </>;
}
