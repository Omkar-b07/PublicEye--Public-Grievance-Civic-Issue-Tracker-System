import ReportPhoto from '../components/ReportPhoto';
import { createElement, useRef, useState } from 'react';
import {
  ArrowRight, BadgeCheck, Check, ChevronRight, CircleCheck, CircleDashed,
  CircleHelp, CircleX, ClipboardList, Clock3, LayoutDashboard, Map as MapIcon,
  MapPin, MapPinPlus, Maximize2, Plus, Wrench, X,
} from 'lucide-react';
import { shortcuts as artwork } from '../utils/categories';
import './civic.css';

const navigation = [
  { key: 'overview', label: 'Overview', Icon: LayoutDashboard },
  { key: 'reports', label: 'My reports', Icon: ClipboardList },
  { key: 'map', label: 'Issue map', Icon: MapIcon },
];

const statuses = {
  PENDING: ['Pending', 'pending', Clock3],
  VERIFIED: ['Verified', 'verified', BadgeCheck],
  IN_PROGRESS: ['In progress', 'in-progress', Wrench],
  RESOLVED: ['Resolved', 'resolved', CircleCheck],
  REJECTED: ['Rejected', 'rejected', CircleX],
};

export function PublicEyeMark({ inverse = false }) {
  return (
    <span className="wordmark">
      <svg width="34" height="40" aria-hidden="true" viewBox="0 0 36 42">
        <path fill={inverse ? '#fff' : '#165acc'} d="M18 41C14 36 1 26 1 17.6a17 17 0 1 1 34 0C35 26 22 36 18 41Z" />
        <path fill={inverse ? '#144fab' : 'white'} d="M4 17.5Q18 -.8 32 17.5Q18 36 4 17.5Z" />
        <circle fill={inverse ? '#64e3c7' : '#009487'} cx="18" cy="17.5" r="6.9" />
        <circle cx="18" cy="17.5" r="3.6" fill="#0b345e" />
        <circle cx="20.4" cy="15.4" r="1.7" fill="white" />
      </svg>
      <span>Public<em>Eye</em></span>
    </span>
  );
}

// Put the actual V2 form, provider controls and validation inside this frame.
export function AuthFrame({ children, extra, logo, headline, description }) {
  return (
    <div className="pe">
      <main className="auth">
        <section className="poster">
          {logo ?? <PublicEyeMark inverse />}
          <div className="poster-body">
            {headline ?? <h1>Your city.<br /><span>Your voice.</span></h1>}
            <p>{description ?? 'Report a pothole, flag a broken streetlight or check when a repair is complete.'}</p>
          </div>
        </section>
        <section className="auth-main"><div className="auth-inner">{children}</div></section>
        {extra}
      </main>
    </div>
  );
}

// onNavigate receives 'overview', 'reports' or 'map'. Account and
// notification controls are supplied by the app to retain their real handlers.
export function CitizenShell({ active, onNavigate, account, logo, children }) {
  return (
    <div className="citizen-shell">
      <a className="skip" href="#content">Skip to content</a>
      <div className="pe compact">
        <header className="mast">
          <div className="wrap mast-inner">
            <button type="button" onClick={() => onNavigate('overview')} aria-label="PublicEye home">
              {logo ?? <PublicEyeMark />}
            </button>
            <nav className="nav" aria-label="Citizen pages">
              {navigation.map(({ key, label, Icon }) => (
                <button type="button" key={key} onClick={() => onNavigate(key)}
                  aria-current={active === key ? 'page' : undefined}>
                  {createElement(Icon, { size: 18, 'aria-hidden': true })} {label}
                </button>
              ))}
            </nav>
            {account}
          </div>
        </header>
      </div>
      <div className={active === 'overview' ? 'pe compact' : 'workspace'}>
        <main id="content" tabIndex={-1} className={active === 'overview' ? 'wrap main' : undefined}>{children}</main>
      </div>
    </div>
  );
}

function CategoryArt({ index }) {
  return index >= 0
    ? <span className="art" data-cat={index} aria-hidden="true" />
    : <MapPinPlus size={34} aria-hidden="true" />;
}

function ServiceGuide({ onReport }) {
  const guide = useRef(null);
  const steps = [
    ['Describe the issue', 'Pick a category, mark the location and add a photo if it helps.'],
    ['Follow your report', 'Open My reports to check the review and see which team is handling the repair.'],
    ['Check the result', 'Review the resolution and leave feedback if the problem remains.'],
  ];
  const close = () => guide.current?.close();
  return (
    <>
      <button type="button" className="subtle" onClick={() => guide.current?.showModal()}>
        <CircleHelp size={18} aria-hidden="true" /> How it works
      </button>
      <dialog ref={guide} aria-label="How it works">
        <div className="inner">
          <div className="row between">
            <h2>How it works</h2>
            <button type="button" aria-label="Close" className="icon-btn close" onClick={close}>
              <X size={21} />
            </button>
          </div>
          <ol className="steps">
            {steps.map(([title, text], index) => (
              <li key={title}><span className="step">{index + 1}</span><div><b>{title}</b><p>{text}</p></div></li>
            ))}
          </ol>
          <button type="button" className="btn" onClick={() => { close(); onReport(); }}>
            <Plus size={19} aria-hidden="true" /> Report an issue
          </button>
        </div>
      </dialog>
    </>
  );
}

export function StatusPill({ status }) {
  const key = String(status ?? '').toUpperCase().replace(/[ -]/g, '_');
  const [label, tone, Icon] = statuses[key] ?? [status || 'Status unavailable', '', CircleDashed];
  return <span className={'status ' + tone}><Icon size={13} aria-hidden="true" /> {label}</span>;
}

// Adapt API rows to {id, title, category, location, timeLabel, imageUrl, status}
// in the existing V2 container. Only pass images approved for the active user.
export function ReportRow({ item, onOpen, badge }) {
  const [failed, setFailed] = useState(null);
  const index = artwork.findIndex(entry => entry.key === item.category);
  return (
    <button type="button" className="report" onClick={() => onOpen(item.id)}>
      {item.imageUrl && failed !== item.imageUrl
        ? <ReportPhoto onError={() => setFailed(item.imageUrl)} className="thumb" src={item.imageUrl} alt="" loading="lazy" />
        : <span className="thumb"><CategoryArt index={index} /></span>}
      <span className="report-copy">
        <b>{item.title}</b>
        <span className="meta">
          {item.location && <><MapPin size={14} aria-hidden="true" /><span className="place">{item.location}</span></>}
          {item.timeLabel && <time>{item.location ? '· ' : ''}{item.timeLabel}</time>}
        </span>
      </span>
      {badge ?? <StatusPill status={item.status} />}
      <span className="chev"><ChevronRight size={18} aria-hidden="true" /></span>
    </button>
  );
}

export function CitizenOverview({
  firstName, cityLabel, reports, reportState, onReport, onOpen, onNavigate,
  map, renderStatus, summary,
}) {
  const items = reports ?? [];
  return (
    <>
      <section className="hero">
        <div>
          <div className="city"><MapPin size={16} aria-hidden="true" />{cityLabel?.trim() || 'Citizen portal'}</div>
          <h1>Welcome{items.length ? ' back' : ''}{firstName ? ', ' + firstName : ''}!</h1>
          <p>Report local issues and track progress in your neighbourhood.</p>
          <div className="hero-actions">
            <button type="button" className="btn light" onClick={() => onReport()}>
              <Plus size={21} aria-hidden="true" /> Report an issue
            </button>
            <ServiceGuide onReport={onReport} />
          </div>
        </div>
      </section>

      <section className="categories">
        <div className="row between cat-head"><h2>Report by category</h2></div>
        <div className="cat-grid">
          {artwork.map(({ key, label }, index) => (
            <button className="cat" key={key} type="button" onClick={() => onReport(key)}>
              <CategoryArt index={index} />{label}
            </button>
          ))}
        </div>
      </section>
      {summary}
      <div className="split">
        <section className="panel">
          <div className="panel-head">
            <h2>My reports</h2>
            <button type="button" className="link" onClick={() => onNavigate('reports')}>
              View all <ArrowRight size={16} aria-hidden="true" />
            </button>
          </div>
          <div className="feed">
            {reportState ?? (items.length
              ? items.slice(0, 3).map(item => (
                <ReportRow key={item.id} item={item} onOpen={onOpen} badge={renderStatus?.(item)} />
              ))
              : <div className="empty">
                <span className="empty-icon"><MapPinPlus size={32} aria-hidden="true" /></span>
                <h3>What needs fixing near you?</h3>
                <p>Choose a category, add a location and describe the problem. You can track every update here.</p>
                <button type="button" className="btn" onClick={() => onReport()}>
                  <Plus size={19} aria-hidden="true" /> Create your first report
                </button>
              </div>)}
          </div>
        </section>
        <section className="panel map-panel">
          <div className="panel-head">
            <h2>Issue map</h2>
            <button type="button" className="link" onClick={() => onNavigate('map')}>
              Expand <Maximize2 size={15} aria-hidden="true" />
            </button>
          </div>
          <div className="map-area">{map}</div>
        </section>
      </div>
    </>
  );
}

// Pass only real timeline entries in chronological order.
export function ProgressList({ updates }) {
  if (!updates?.length) return null;
  return (
    <ol className="steps">
      {updates.map(({ id, label, timeLabel }) => (
        <li key={id}>
          <span className="step done"><Check size={16} aria-hidden="true" /></span>
          <div><b>{label}</b>{timeLabel && <p>{timeLabel}</p>}</div>
        </li>
      ))}
    </ol>
  );
}
