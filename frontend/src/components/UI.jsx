import { createElement, useEffect, useRef, useState } from 'react';
import { Inbox, Search, X } from 'lucide-react';
import Loader from './Loader';

export function Brand() {
  return <span className="brand"><img src="/mark.svg" alt="" /><span>Public<span>Eye</span></span></span>;
}

export function PageHeader({ title, subtitle, children }) {
  return <div className="page-head">
    <div><h1>{title}</h1><p>{subtitle}</p></div>{children}
  </div>;
}

export function Stats({ items }) {
  return <dl className="stats">{items.map(([label, value, Icon, tone]) =>
    <div key={label} className="panel metric">
      <dt><span className={`symbol ${tone}`}>{createElement(Icon, { size: 21 })}</span>{label}</dt>
      <dd>{value}</dd>
    </div>
  )}</dl>;
}

export function Tabs({ choices, value, onChange, label }) {
  return <div role="group" aria-label={label} className="tabs">
    {choices.map(([key, name, Icon]) => <button type="button" aria-pressed={value === key}
      key={key} onClick={() => onChange(key)}>{Icon && createElement(Icon, { size: 16 })}{name}</button>)}
  </div>;
}

export function Filters({ search, onSearch, status, onStatus, children }) {
  return <div className="filters">
    <label className="search"><Search size={18} />
      <input type="search" aria-label="Search reports" placeholder="Search reports" value={search}
        onChange={e => onSearch(e.target.value)} maxLength={100} />
    </label>
    {onStatus && <select aria-label="Filter by status" value={status} onChange={e => onStatus(e.target.value)}>
      <option value="">All statuses</option>
      {['PENDING', 'VERIFIED', 'IN_PROGRESS', 'RESOLVED', 'REJECTED'].map(s =>
        <option key={s} value={s}>{s[0] + s.slice(1).toLowerCase().replace('_', ' ')}</option>)}
    </select>}
    {children}
  </div>;
}

export function Results({ resource, empty, children, reset }) {
  if (resource.loading) return <Loader />;
  if (resource.error) return <div className="panel state" role="alert">Couldn’t load reports.
    <button className="btn" onClick={resource.reload}>Try again</button></div>;
  if (empty) return <div className="panel state"><Inbox size={38} /><h2>{empty}</h2>
    {reset && <button className="link" onClick={reset}>Clear filters</button>}</div>;
  return children;
}

export function Dialog({ title, close, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return <dialog ref={ref} aria-labelledby="dialog-title" onCancel={close}>
    <div className="row between"><h2 id="dialog-title">{title}</h2>
      <button aria-label="Close" className="icon" onClick={close}><X /></button></div>
    {children}
  </dialog>;
}

export function Action({ children, run, ...props }) {
  const [busy, setBusy] = useState(false);
  return <button type="button" {...props} disabled={busy || props.disabled} onClick={async () => {
    setBusy(true);
    try { await run(); } finally { setBusy(false); }
  }}>{busy ? 'Working…' : children}</button>;
}
