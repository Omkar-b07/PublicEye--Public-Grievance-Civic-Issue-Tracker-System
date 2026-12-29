import ReportPhoto from './ReportPhoto';
import { Link } from 'react-router-dom';
import { MapPin } from 'lucide-react';
import { date, locationText, photo } from '../utils/reports';
import StatusBadge from './StatusBadge';
import { Deadline } from './ReportMeta';

export default function Queue({ issues, actions }) {
  return <section className="queue panel" aria-label="Reports">
    {issues.map(issue => <article key={issue.id}>
      <div className="row">
        {issue.image_url && <ReportPhoto loading="lazy" src={photo(issue)} alt="" />}
        <div className="summary">
          <small>{issue.category} · {date(issue.created_at)}</small>
          <h3><Link to={`/issue/${issue.id}`}>{issue.title}</Link></h3>
          <p className="row"><MapPin size={14} />{locationText(issue)}</p>
          {issue.escalated_at && <small className="danger">{issue.is_false_resolution ? 'Resolution disputed' : 'Escalated'} · {new Date(issue.escalated_at).toLocaleString()}</small>}
          {issue.resolved_at && <small>Resolved · {date(issue.resolved_at)}</small>}
        </div>
      </div>
      <div className="row wrap"><StatusBadge status={issue.status} /><StatusBadge status={issue.priority} /><Deadline issue={issue} /></div>
      <div className="actions row wrap">{actions(issue)}</div>
    </article>)}
  </section>;
}
