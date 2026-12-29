import ReportPhoto from './ReportPhoto';
import { Link } from 'react-router-dom';
import { MapPin } from 'lucide-react';
import { date, locationText, photo } from '../utils/reports';
import StatusBadge from './StatusBadge';
import { Deadline, Upvote } from './ReportMeta';

export default function IssueCard({ issue, changed }) {
  return <article className="panel report">
    {issue.image_url && <ReportPhoto loading="lazy" className="cover" src={photo(issue)} alt="" />}
    <div className="stack">
      <div className="row between"><StatusBadge status={issue.status} /><Deadline issue={issue} /></div>
      <small>{issue.category} · <StatusBadge status={issue.priority} /></small>
      <h2><Link to={`/issue/${issue.id}`}>{issue.title}</Link></h2>
      <p className="excerpt">{issue.description}</p>
      <p className="row"><MapPin size={15} /><span className="ellipsis">{locationText(issue)}</span></p>
      <footer className="row between"><small>{date(issue.created_at)}</small><Upvote issue={issue} changed={changed} /></footer>
    </div>
  </article>;
}
