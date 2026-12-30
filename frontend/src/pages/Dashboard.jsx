import { lazy, Suspense, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { CircleCheck, ClipboardList, Clock, Hammer, LayoutGrid, Map, Plus } from 'lucide-react';
import IssueCard from '../components/IssueCard';
import { Filters, PageHeader, Results, Stats, Tabs } from '../components/UI';
import { fetchIssues, allPages } from '../api/issuesApi';
import { CitizenOverview } from '../civic/CivicUI';
import { useAuth } from '../context/AuthContext';
import Loader from '../components/Loader';
import { date, locationText, matches, photo, useReports } from '../utils/reports';

const MapComponent = lazy(() => import('../components/MapComponent'));
const load = () => allPages(fetchIssues);

export default function Dashboard() {
  const [params, setParams] = useSearchParams();
  const view = params.get('view');
  const navigate = useNavigate();
  const { user } = useAuth();
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const resource = useReports(load);
  const issues = resource.data || [];
  const filtered = issues.filter(i => matches(i, search, status));
  const count = key => issues.filter(i => i.status === key).length;
  if (view !== 'map' && view !== 'reports') {
    // The API scopes results to the signed-in citizen and sorts newest first.
    const recent = issues.slice(0, 3).map(issue => ({
      id: issue.id, title: issue.title, category: issue.category, status: issue.status,
      location: locationText(issue), imageUrl: photo(issue), timeLabel: date(issue.created_at),
    }));
    return <CitizenOverview firstName={user.name?.trim().split(/\s+/)[0]} reports={recent}
      reportState={!resource.data ? <Results resource={resource} /> : null}
      onNavigate={key => setParams({ view: key })}
      onReport={category => navigate(category ? '/report?category=' + encodeURIComponent(category) : '/report')}
      onOpen={id => navigate('/issue/' + id)}
      map={<Suspense fallback={<Loader text="Opening map..." />}>
        <MapComponent issues={issues} height="100%" />
      </Suspense>} />;
  }

  return <>
    <PageHeader title={view === 'map' ? 'Issue map' : 'My reports'} subtitle="Track your reports and follow their progress.">
      <Link className="btn primary" to="/report"><Plus size={18} />Report issue</Link>
    </PageHeader>
    {issues.length > 0 && <Stats items={[
      ['Total reports', issues.length, ClipboardList, 'blue'], ['Pending', count('PENDING'), Clock, 'amber'],
      ['In progress', count('IN_PROGRESS'), Hammer, 'sky'], ['Resolved', count('RESOLVED'), CircleCheck, 'teal'],
    ]} />}
    <Filters search={search} onSearch={setSearch} status={status} onStatus={setStatus}>
      <Tabs label="Display" choices={[[ 'reports', 'Cards', LayoutGrid ], ['map', 'Map', Map]]} value={view}
        onChange={v => setParams({ view: v })} />
    </Filters>
    <Results resource={resource} empty={!(view === 'map' && !issues.length) && !filtered.length && (issues.length ? 'No matching reports' : 'Your first report will appear here')}
      reset={issues.length ? () => { setStatus(''); setSearch(''); } : null}>
      {view === 'map' ? <MapComponent issues={filtered} height="55vh" /> :
        <div className="cards">{filtered.map(i => <IssueCard key={i.id} issue={i} changed={resource.replace} />)}</div>}
    </Results>
  </>;
}
