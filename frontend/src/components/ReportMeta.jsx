import { useEffect, useState } from 'react';
import { Clock3, ThumbsUp } from 'lucide-react';
import toast from 'react-hot-toast';
import { upvoteIssue } from '../api/issuesApi';
import { deadline } from '../utils/reports';
import { Action } from './UI';

export function Deadline({ issue }) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const tick = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(tick);
  }, []);
  const text = deadline(issue, now);
  return text && <span className={`row ${text === 'Overdue' ? 'danger' : ''}`}><Clock3 size={14} />{text}</span>;
}

export function Upvote({ issue, changed }) {
  return <Action className="btn vote" aria-label="Upvote" aria-pressed={issue.user_has_upvoted} run={async () => {
    try { changed({ ...issue, ...await upvoteIssue(issue.id) }); }
    catch { toast.error('Couldn’t update your vote. Please try again.'); }
  }}><ThumbsUp size={15} />{issue.upvotes}</Action>;
}
