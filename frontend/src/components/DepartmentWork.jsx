import ReportPhoto from './ReportPhoto';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CheckCircle, Clock3, Flag, History, Play, Send } from 'lucide-react';
import { Action, Dialog } from './UI';
import { Reference, ReportLocation, Thumbnail } from './AdminViews';
import ImageUploader from './ImageUploader';
import { date, label, photo } from '../utils/reports';
import { active, history, phase, remaining, timeLeft } from '../utils/department';
import { escalateIssue, fetchRepairPhoto, resolveIssue, startWork } from '../api/issuesApi';

function AfterPhoto({ id, loadPhoto }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    let src;
    loadPhoto(id, controller.signal).then(blob => {
      if (controller.signal.aborted) return;
      src = URL.createObjectURL(blob);
      setUrl(src);
    }).catch(() => { if (!controller.signal.aborted) setUrl(null); });
    return () => { controller.abort(); if (src) URL.revokeObjectURL(src); };
  }, [id, loadPhoto]);
  return url ? <img alt="After repair" src={url} /> :
    <small role="status">{url === null ? 'Photo unavailable' : 'Loading photo…'}</small>;
}

export function WorkHistory({ issue, loadPhoto = fetchRepairPhoto }) {
  const events = history(issue);
  return <>
    <h3>{issue.title}</h3>
    <p className="description">{issue.description}</p>
    {(issue.image_url || issue.has_repair_photo) && <div className="work-photos">
      {issue.image_url && <figure><figcaption>Before</figcaption><ReportPhoto src={photo(issue)} alt="Before repair" /></figure>}
      {issue.has_repair_photo && <figure><figcaption>After</figcaption><AfterPhoto id={issue.id} loadPhoto={loadPhoto} /></figure>}
    </div>}
    {events.length ? <ol className="work-events">{events.map(({ event, at, remarks }, index) =>
      <li key={at + index}>
        <strong>{event}</strong><small>{new Date(at).toLocaleString()}</small>
        {remarks && <p className="description">{remarks}</p>}
      </li>)}</ol> : <p>No recorded updates.</p>}
    {issue.feedback_rating != null && <p>Citizen rating · {issue.feedback_rating}/5 {loadPhoto === fetchRepairPhoto && issue.feedback_text}</p>}
  </>;
}

function Resolution({ onSave, busy }) {
  const [image, setImage] = useState(null);
  return <form className="stack" onSubmit={e => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    if (image) data.set('image', image);
    onSave(data);
  }}>
    <label>Resolution remarks<textarea name="remarks" maxLength={2000} rows={4} placeholder="Describe the completed repair" /></label>
    <fieldset className="stack"><legend>After repair</legend>
      <small>Use a still image up to 40 megapixels.</small>
      <ImageUploader selectedImage={image} onImageChange={setImage} />
    </fieldset>
    <p>This closes the assignment and allows the citizen to review the repair.</p>
    <button className="btn primary" disabled={busy}><CheckCircle size={17} />{busy ? 'Saving…' : 'Confirm resolution'}</button>
  </form>;
}

const tones = { Assigned: 'VERIFIED', 'In progress': 'IN_PROGRESS', Resolved: 'RESOLVED',
  Rejected: 'REJECTED', Disputed: 'REJECTED', 'Awaiting review': 'PENDING' };

export default function DepartmentWork({ issue, now, update }) {
  const [dialog, setDialog] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const state = phase(issue);
  const ms = active(issue) ? remaining(issue, now) : NaN;
  const close = () => { setDialog(''); setError(''); };
  async function run(operation, message) {
    setBusy(true);
    setError('');
    try {
      await update(operation, message);
      setDialog('');
    } catch (err) {
      setError(err.response?.data?.detail || 'Unable to update this report. Please try again.');
    } finally { setBusy(false); }
  }
  return <article className={'admin-record work-row' + (ms < 0 ? ' work-late' : '')}>
    <div className="admin-summary">
      <Thumbnail issue={issue} />
      <div>
        <small>{issue.category}</small>
        <h3><Link to={'/issue/' + issue.id}>{issue.title}</Link></h3>
        <ReportLocation issue={issue} />
        <Reference id={issue.id} />
      </div>
    </div>
    <div className="admin-field">
      <small>Submitted</small>{date(issue.created_at)}
      {Number.isFinite(ms) && <>
        <small>Deadline</small><time dateTime={issue.deadline_at}>{new Date(issue.deadline_at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</time>
        <span className={'work-clock ' + (ms < 0 ? 'danger' : '')}><Clock3 size={14} />{timeLeft(ms)}</span>
      </>}
      {issue.resolved_at && <small>Resolved · {date(issue.resolved_at)}</small>}
    </div>
    <div className="admin-flags">
      <span className={'badge ' + tones[state]}>{state}</span>
      <span className={'admin-priority ' + issue.priority}><Flag size={13} />{label(issue.priority)} priority</span>
      {issue.escalated_at && (active(issue) || state === 'Disputed') && <small className="danger">Escalated · {date(issue.escalated_at)}</small>}
      {state === 'Disputed' && <small>Awaiting senior review</small>}
    </div>
    <div className="admin-actions">
      {state === 'Assigned' && <Action className="btn primary" disabled={busy} aria-label="Start work" aria-description="Record the start of work"
        run={() => run(() => startWork(issue.id), 'Work started')}><Play size={15} />Start work</Action>}
      {state === 'In progress' && <button className="btn primary" aria-label="Mark resolved" aria-description="Add remarks and a repair photo"
        disabled={busy} onClick={() => setDialog('Mark resolved')}><CheckCircle size={15} />Mark resolved</button>}
      {active(issue) && !issue.escalated_at && <button className="btn" disabled={busy} aria-label="Escalate" aria-description="Send for senior review"
        onClick={() => setDialog('Escalate report?')}><AlertTriangle size={15} />Escalate</button>}
      <button className="btn" disabled={busy} aria-label="History" aria-description="View photos and recorded updates" onClick={() => setDialog('Work history')}>
        <History size={15} />History</button>
      {!dialog && error && <p className="error" role="alert">{error}</p>}
    </div>
    {dialog && <Dialog title={dialog} close={close}>
      {dialog === 'Work history' ? <WorkHistory issue={issue} /> : <>
        <strong>{issue.title}</strong>
        {dialog === 'Mark resolved' ? <Resolution busy={busy} onSave={data =>
          run(() => resolveIssue(issue.id, data), 'Report resolved')} /> : <>
          <p>Send this complaint to senior authority for review? Your department will retain the assignment.</p>
          <Action className="btn primary" run={() => run(() => escalateIssue(issue.id), 'Escalated for review')}>
            <Send size={16} />Confirm escalation</Action>
        </>}
        {error && <p className="error" role="alert">{error}</p>}
      </>}
    </Dialog>}
  </article>;
}
