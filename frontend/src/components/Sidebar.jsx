import { createElement } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Flag, Download, AlertTriangle, Clock3, CircleCheck, Wrench, BarChart3, Building2, ClipboardList, Copy, LayoutDashboard, ListChecks, Settings, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { home } from '../utils/roles';
import { Brand } from './UI';

export default function Sidebar({ openProfile, close }) {
  const { user } = useAuth();
  const { search, pathname } = useLocation();
  const path = home[user.role];
  const admin = user.role === 'admin';
  const department = user.role === 'department';
  const senior = user.role === 'senior_authority';
  const items = senior ? [
    [path, 'Overview', LayoutDashboard],
    [path + '?view=performance', 'Department Performance', Building2],
    [path + '?view=escalated', 'Escalated Complaints', AlertTriangle],
    [path + '?view=overdue', 'Overdue Complaints', Clock3],
    [path + '?view=disputed', 'Disputed Complaints', Flag],
    [path + '?view=analytics', 'Analytics', BarChart3],
    [path + '?view=reports', 'Reports and Export', Download],
  ] : department ? [
    [path, 'Overview', LayoutDashboard],
    [path + '?view=assigned', 'Assigned Reports', ClipboardList],
    [path + '?view=working', 'Work in Progress', Wrench],
    [path + '?view=resolved', 'Resolved Reports', CircleCheck],
    [path + '?view=overdue', 'Overdue Reports', Clock3],
    [path + '?view=escalated', 'Escalated Reports', AlertTriangle],
    [path + '?view=performance', 'Performance', BarChart3],
  ] : admin ? [
    [path, 'Overview', LayoutDashboard],
    [path + '?view=reports', 'All Reports', ClipboardList],
    [path + '?view=pending', 'Pending Verification', ListChecks],
    [path + '?view=duplicates', 'Duplicate Reports', Copy],
    [path + '?view=departments', 'Department Management', Building2],
    [path + '?view=analytics', 'Analytics', BarChart3],
    [path + '?view=users', 'User Management', Users],
  ] : [[path, 'Dashboard', LayoutDashboard]];
  const view = new URLSearchParams(search).get('view');
  const current = view ? pathname + '?view=' + view : pathname;
  return <>
    <Link to={path} onClick={close}><Brand /></Link>
    <nav aria-label="Main">
      <p className="eyebrow">Workspace</p>
      {items.map(([url, name, Icon]) => <NavLink key={url} to={url} onClick={close}
        aria-current={current === url ? 'page' : 'false'}
        className={() => current === url ? 'selected' : ''}>{createElement(Icon, { size: 19 })}{name}</NavLink>)}
    </nav>
    <nav aria-label="Account">
      <button onClick={openProfile}><Settings size={19} />Profile Settings</button>
    </nav>
  </>;
}
