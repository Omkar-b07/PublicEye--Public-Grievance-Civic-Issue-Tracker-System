import ReportPhoto from '../components/ReportPhoto';
import { lazy, Suspense, useCallback, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Star } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { home } from '../utils/roles';
import { photo, locationText, useReports } from '../utils/reports';
import { fetchIssue, submitIssueFeedback, flagFalseResolution } from '../api/issuesApi';
import { Deadline, Upvote } from '../components/ReportMeta';
import MapComponent from '../components/MapComponent';
import StatusBadge from '../components/StatusBadge';
import { Action } from '../components/UI';
import Loader from '../components/Loader';
import api from '../api/axios';

const DemoHistory = import.meta.env.DEV && import.meta.env.VITE_PUBLIC_EYE_DEMO === 'true'
  ? lazy(() => import('./DemoHistory')) : null;
const demoPhoto = (id, signal) => api.get('/demo/repairs/' + id, { signal, responseType: 'blob' }).then(r => r.data);

function Feedback({ issue, changed }) {
  const { user } = useAuth();
  const [rating, setRating] = useState(0);
  const [text, setText] = useState('');
  if (issue.status !== 'RESOLVED') return null;

  async function send(flag) {
    if (flag && !window.confirm('Report a false resolution to senior authority?')) return;
    try {
      changed(await (flag ? flagFalseResolution(issue.id) : submitIssueFeedback(issue.id, { rating, text })));
      toast.success(flag ? 'Sent for review' : 'Feedback submitted');
    } catch (error) { toast.error(error.response?.data?.detail || 'Unable to submit.'); }
  }

  return <section className="panel pad stack">
    <h2>Resolution feedback</h2>
    {issue.is_false_resolution && <p className="danger">Resolution disputed</p>}
    {issue.feedback_rating ? <p>Rating {issue.feedback_rating}/5 · {issue.feedback_text}</p> :
      issue.is_false_resolution ? <p>Awaiting senior review.</p> : user.id === issue.created_by ? <>
        <div className="row" role="group" aria-label="Rate the resolution">
          {[1, 2, 3, 4, 5].map(n => <button key={n} className="icon" aria-label={`${n} out of 5`}
            aria-pressed={n === rating} onClick={() => setRating(n)}><Star color="#A66200" fill={n <= rating ? '#FFCA5B' : 'none'} /></button>)}
        </div>
        <label>Comments (optional)<textarea value={text} onChange={e => setText(e.target.value)} maxLength={1500} /></label>
        <div className="row between wrap">
          <Action className="btn primary" disabled={!rating} run={() => send(false)}>Submit feedback</Action>
          <Action className="link danger" run={() => send(true)}>Report false resolution</Action>
        </div>
      </> : <p>Awaiting feedback from the reporter.</p>}
  </section>;
}

export default function IssueDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const load = useCallback(() => fetchIssue(id), [id]);
  const resource = useReports(load);
  const [edited, setEdited] = useState(null);
  const issue = edited || resource.data;
  const back = <Link className="link row" to={home[user.role]}><ArrowLeft size={16} />Back to dashboard</Link>;
  if (resource.loading) return <Loader text="Loading report…" />;
  if (resource.error) return <>{back}<p role="alert">This report is unavailable. <button className="link" onClick={resource.reload}>Retry</button></p></>;
  return <>
    {back}
    <div className="columns detail">
      <div className="stack">
        <article className="panel pad stack">
          <div className="row wrap"><StatusBadge status={issue.status} /><StatusBadge status={issue.priority} /><Deadline issue={issue} /></div>
          <h1>{issue.title}</h1>
          <small>{issue.category} · {new Date(issue.created_at).toLocaleString()}</small>
          {DemoHistory && user.role === 'citizen' ?
            <Suspense fallback={<Loader text="Loading history…" />}>
              <DemoHistory issue={issue} loadPhoto={demoPhoto} />
            </Suspense> : <>
          <p className="description">{issue.description}</p>
          {issue.image_url && <ReportPhoto expand className="attachment" src={photo(issue)} alt={issue.title} />}
          </>}
          <footer className="row between"><span>{issue.assignee?.name || (issue.status === 'PENDING' || issue.status === 'VERIFIED' ? 'Awaiting assignment' : '')}</span><Upvote issue={issue} changed={setEdited} /></footer>
          {issue.resolved_at && <strong>Resolved on {new Date(issue.resolved_at).toLocaleString()}</strong>}
        </article>
        <Feedback issue={issue} changed={setEdited} />
      </div>
      <section className="panel pad stack">
        <h2>Location</h2><p>{locationText(issue)}</p>
        <MapComponent issues={[issue]} />
        <small>GPS · {issue.latitude.toFixed(6)}, {issue.longitude.toFixed(6)}</small>
      </section>
    </div>
  </>;
}
