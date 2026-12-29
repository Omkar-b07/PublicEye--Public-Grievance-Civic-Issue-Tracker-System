import { useEffect, useState } from 'react';
import api from '../api/axios';

export function useReports(load) {
  const [state, setState] = useState({ loading: true });
  const [version, refresh] = useState(0);
  useEffect(() => {
    let cancelled = false;
    load().then(data => {
      if (!cancelled) setState({ data });
    }).catch(() => {
      if (!cancelled) setState({ error: true });
    });
    return () => { cancelled = true; };
  }, [load, version]);
  const replace = issue => setState(s => ({ data: s.data.map(i => i.id === issue.id ? issue : i) }));
  return { ...state, replace, reload: () => { setState({ loading: true }); refresh(v => v + 1); } };
}

export function matches(issue, search, status) {
  const query = search.trim().toLowerCase();
  return (!status || issue.status === status) &&
    [issue.title, issue.description, issue.address, issue.category].some(s => s?.toLowerCase().includes(query));
}

export function photo(issue) {
  const url = issue.image_url;
  if (!url) return null;
  return /^https?:\/\//.test(url) ? url : api.defaults.baseURL + url;
}

export const locationText = issue => issue.address || `${issue.latitude.toFixed(5)}, ${issue.longitude.toFixed(5)}`;
export const date = value => new Date(value).toLocaleDateString('en-GB', { dateStyle: 'medium' });
export const label = value => value[0] + value.slice(1).toLowerCase().replace('_', ' ');

export function deadline(issue, now = new Date()) {
  if (['RESOLVED', 'REJECTED'].includes(issue.status)) return '';
  const allowed = { HIGH: 24, MEDIUM: 72, LOW: 120 }[issue.priority] || 72;
  const minutes = Math.ceil((new Date(issue.created_at).getTime() + allowed * 3600000 - now) / 60000);
  if (minutes <= 0) return 'Overdue';
  const hours = Math.floor(minutes / 60);
  return hours >= 24 ? `${Math.floor(hours / 24)}d ${hours % 24}h left` : `${hours}h ${minutes % 60}m left`;
}
