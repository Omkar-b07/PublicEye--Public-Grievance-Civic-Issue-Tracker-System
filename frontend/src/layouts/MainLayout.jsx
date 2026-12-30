import { useLayoutEffect, useRef, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { X } from 'lucide-react';
import Sidebar from '../components/Sidebar';
import { CitizenShell } from '../civic/CivicUI';
import { useAuth } from '../context/AuthContext';
import Navbar, { AccountMenu } from '../components/Navbar';
import EditProfileModal from '../components/EditProfileModal';

export default function MainLayout() {
  const [profile, setProfile] = useState(false);
  const menu = useRef(null);
  const { user } = useAuth();
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  useLayoutEffect(() => { window.scrollTo(0, 0); }, [pathname, search]);
  if (user.role === 'citizen') {
    const view = new URLSearchParams(search).get('view');
    const active = pathname === '/dashboard' ? (['map', 'reports'].includes(view) ? view : 'overview') : null;
    return <>
      <CitizenShell active={active} onNavigate={key => navigate(key === 'overview' ? '/dashboard' : '/dashboard?view=' + key)}
        account={<AccountMenu key={pathname + search} citizen openProfile={() => setProfile(true)} />}>
        <Outlet />
      </CitizenShell>
      {profile && <EditProfileModal onClose={() => setProfile(false)} />}
    </>;
  }
  const close = () => menu.current.close();
  const openProfile = () => { close(); setProfile(true); };
  return <div className={['admin', 'department', 'senior_authority'].includes(user.role) ? 'layout admin-layout' : 'layout'}>
    <a className="skip" href="#content">Skip to content</a>
    <aside className="rail"><Sidebar openProfile={openProfile} /></aside>
    <dialog className="drawer" aria-label="Navigation" ref={menu}>
      <button aria-label="Close menu" className="icon" onClick={close}><X /></button>
      <Sidebar openProfile={openProfile} close={close} />
    </dialog>
    <div className="workspace">
      <Navbar openMenu={() => menu.current.showModal()} openProfile={openProfile} />
      <main id="content" key={pathname}><Outlet /></main>
    </div>
    {profile && <EditProfileModal onClose={() => setProfile(false)} />}
  </div>;
}
