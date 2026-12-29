import { useCallback, useState } from 'react';
import { AlertTriangle, History, RotateCcw, ShieldCheck } from 'lucide-react';
import toast from 'react-hot-toast';
import { Action, Dialog, Filters } from './UI';
import { Empty, Pages, Reference, ReportLocation, Skeleton, Thumbnail } from './AdminViews';
import { WorkHistory } from './DepartmentWork';
import StatusBadge from './StatusBadge';
import { fetchAuthorityPhoto, fetchIssue, interveneIssue, triggerAutoEscalation } from '../api/issuesApi';
import { date, matches, useReports } from '../utils/reports';
import { disputed, escalated, overdue, reviewable } from '../utils/authority';
import { remaining, timeLeft } from '../utils/department';

function Review({ id, close, refresh, now, deadline }) {
  const load = useCallback(() => fetchIssue(id), [id]);
  const resource = useReports(load);
  const issue = resource.data;
  const [decision, setDecision] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const reopen = decision === 'reopen';
  const reason = issue?.work_history?.filter(e => e.event === 'Resolution disputed').at(-1)?.remarks;
  async function submit() {
    if (reopen && !note.trim()) return setError('Explain why the repair needs to be reopened.');
    try {
      await interveneIssue(id, note.trim() || undefined, reopen);
      toast.success(reopen ? 'Returned to the assigned department' : 'Review completed');
      close();
      refresh();
    } catch (err) { setError(err.response?.data?.detail || 'Decision could not be saved. Please retry.'); }
  }
  return <Dialog title={decision ? (reopen ? 'Reopen complaint?' : 'Confirm resolution?') : 'Complaint review'} close={close}>
    {resource.loading ? <Skeleton /> : resource.error ? <p role="alert">Unable to load this complaint. <button className="link" onClick={resource.reload}>Retry</button></p> :
      decision ? <>
        <strong>{issue.title}</strong>
        <p>{reopen ? 'The department will need to start work again. The original deadline stays in effect.' :
          'This closes the review and marks the complaint resolved.'}</p>
        <label>Decision remarks{!reopen && ' (optional)'}<textarea rows={4} required={reopen} value={note} maxLength={2000}
          onChange={e => { setNote(e.target.value); setError(''); }} /></label>
        {error && <p role="alert" className="error">{error}</p>}
        <div className="row wrap end">
          <button className="btn" onClick={() => { setDecision(''); setError(''); }}>Back</button>
          <Action className="btn primary" run={submit}>{reopen ? 'Confirm reopening' : 'Confirm resolution'}</Action>
        </div>
      </> : <>
        <p>{issue.category} · {issue.assignee?.name || 'Unassigned'}</p>
        <ReportLocation issue={issue} />
        {disputed(issue) && <section className="authority-reason">
          <strong>Citizen dispute</strong><p>{reason || 'No reason recorded.'}</p>
          <p>Feedback · {issue.feedback_text || 'No written feedback recorded.'}</p>
        </section>}
        {!disputed(issue) && issue.feedback_text && <p>Citizen feedback · {issue.feedback_text}</p>}
        <WorkHistory issue={issue} loadPhoto={fetchAuthorityPhoto} />
        {reviewable({ ...issue, deadline_at: deadline }, now) && <div className="row wrap">
          {disputed(issue) && issue.assigned_to && <button className="btn" onClick={() => setDecision('reopen')}>
            <RotateCcw size={16} />Reopen</button>}
          <button className="btn primary" onClick={() => setDecision('resolve')}><ShieldCheck size={16} />Intervene &amp; resolve</button>
        </div>}
      </>}
  </Dialog>;
}

export default function AuthorityReview({ title, rows, now, names, refresh, allowEscalation }) {
  const [search, setSearch] = useState('');
  const reports = rows.filter(i => matches(i, search) || i.id.includes(search.trim()));
  const [selected, select] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const eligible = reports.filter(i => overdue(i, now) && !i.escalated_at);
  async function escalate() {
    try {
      const { count } = await triggerAutoEscalation(confirm);
      toast.success(count ? 'Complaints escalated · ' + count : 'No selected complaints are still eligible.');
    } catch { toast.error('Unable to escalate. Refresh and retry.'); }
    finally { setConfirm(null); refresh(); }
  }
  return <section className="panel admin-list authority-list">
    <div className="admin-list-title row between wrap">
      <h2>{title} <span>{reports.length}</span></h2>
      {allowEscalation && <button className="btn primary" disabled={!eligible.length}
        onClick={() => setConfirm(eligible.slice(0, 200).map(i => i.id))}>
        <AlertTriangle size={16} />Escalate overdue ({Math.min(eligible.length, 200)})</button>}
    </div>
    {!!rows.length && <Filters search={search} onSearch={setSearch} />}
    {reports.length ? <Pages key={search} items={reports}>{items => items.map(i =>
      <article className="admin-record" key={i.id}>
        <div className="admin-summary">
          <Thumbnail issue={i} />
          <div><small>{i.category}</small><h3>{i.title}</h3><ReportLocation issue={i} /><Reference id={i.id} /></div>
        </div>
        <div className="admin-field">
          <small>Department</small>{names.get(i.assigned_to) || 'Unassigned'}
          <small>Submitted</small>{i.created_at ? date(i.created_at) : 'Unknown'}
        </div>
        <div className="admin-flags">
          {disputed(i) ? <span className="badge REJECTED">Disputed</span> : <StatusBadge status={i.status} />}
          {escalated(i) && <small>Escalated · {date(i.escalated_at)}</small>}
          {overdue(i, now) && <small className="danger">{timeLeft(remaining(i, now))}</small>}
        </div>
        <div className="authority-row-buttons">
          <button className="btn" onClick={() => select(i)}><History size={16} />{reviewable(i, now) ? 'Review' : 'Details'}</button>
          {overdue(i, now) && !i.escalated_at && <button className="btn primary" onClick={() => setConfirm([i.id])}>Escalate</button>}
        </div>
      </article>)}</Pages> :
      <Empty title={!search && title === 'Needs review' ? 'No reports need review' : 'No matching complaints'}
        text="Only complaints in the current selection appear here." />}
    {selected && <Review key={selected.id} id={selected.id} deadline={selected.deadline_at} close={() => select(null)} refresh={refresh} now={now} />}
    {confirm && <Dialog title="Confirm escalation" close={() => setConfirm(null)}>
      <p>Send {confirm.length} overdue {confirm.length === 1 ? 'complaint' : 'complaints'} for senior review?
        Only complaints that are still eligible will be escalated.</p>
      {confirm.length === 200 && <p>Each batch includes up to 200 complaints.</p>}
      <div className="row wrap end"><button className="btn" onClick={() => setConfirm(null)}>Cancel</button>
        <Action className="btn primary" run={escalate}>Confirm escalation</Action></div>
    </Dialog>}
  </section>;
}
