import { useEffect, useRef, useState } from 'react';
import { Bell, ChevronDown, LogOut, Menu, UserRound } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { roles } from '../utils/roles';
import { Brand } from './UI';

export function AccountMenu({ openProfile, citizen = false }) {
  const { user, logout } = useAuth();
  const [panel, setPanel] = useState('');
  const ref = useRef(null);
  const name = user.name?.trim() || roles[user.role];
  const toggle = key => setPanel(panel === key ? '' : key);
  useEffect(() => {
    const close = e => {
      if (!ref.current?.contains(e.target) || e.key === 'Escape') setPanel('');
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', close);
    };
  }, []);
  return <div className={citizen ? 'user-zone menu-wrap' : 'row account'} ref={ref}>
    {!['admin', 'department', 'senior_authority'].includes(user.role) && <button className={citizen ? 'icon-btn' : 'icon'} aria-label="Notifications" aria-expanded={panel === 'alerts'} onClick={() => toggle('alerts')}><Bell size={20} /></button>}
    {citizen && <span className="sep" />}
    <button className={citizen ? 'profile' : 'row identity'} aria-label="Account menu" aria-expanded={panel === 'user'} onClick={() => toggle('user')}>
      <span className={citizen ? 'initials' : 'avatar'}>{name.split(/\s+/).slice(0, 2).map(s => s[0]).join('').toUpperCase()}</span>
      <span className={citizen ? 'profile-copy' : undefined}>{citizen ? <b>{name}</b> : name}<small>{roles[user.role]}</small></span><ChevronDown size={16} />
    </button>
    {panel && <div className="pop panel stack">
      {panel === 'alerts' ? <><strong>Notifications</strong><p>No new notifications</p></> : <>
        <strong>{user.name}</strong><small>{user.email}</small>
        {!['admin', 'department', 'senior_authority'].includes(user.role) && <button className="row" onClick={() => { setPanel(''); openProfile(); }}><UserRound size={16} />Profile settings</button>}
        <button className="row" onClick={logout}><LogOut size={16} />Log out</button>
      </>}
    </div>}
  </div>;
}

export default function Navbar({ openMenu, openProfile }) {
  const { user } = useAuth();
  return <header className="bar">
    <button className="icon mobile" onClick={openMenu} aria-label="Open menu"><Menu /></button>
    <span className="mobile"><Brand /></span>
    <strong>{roles[user.role]} portal</strong>
    <AccountMenu openProfile={openProfile} />
  </header>;
}
