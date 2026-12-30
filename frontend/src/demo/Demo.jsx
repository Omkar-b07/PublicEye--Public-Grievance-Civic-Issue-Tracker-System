import { useState } from 'react';
import { MemoryRouter } from 'react-router-dom';
import toast from 'react-hot-toast';
import App from '../App';
import { DemoSession } from '../context/AuthContext';
import { home, roles } from '../utils/roles';
import { sandbox } from './store';
import './demo.css';

export default function Demo() {
  const [role, setRole] = useState(sandbox.user.role);
  function switchRole(next) {
    toast.remove();
    sandbox.switchRole(next);
    window.history.replaceState(null, '', '/demo?role=' + next);
    setRole(next);
  }
  return <>
    <section aria-label="Demo controls" className="demo-bar">
      <strong>Demo</strong>
      <span>Fictional reports · Changes reset on refresh</span>
      <select aria-label="Switch demo role" value={role} onChange={e => switchRole(e.target.value)}>
        {Object.entries(roles).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
      </select>
      <button onClick={() => window.location.reload()}>Reset</button>
      <a href="/login">Exit demo</a>
    </section>
    <MemoryRouter key={role} initialEntries={[home[role]]}>
      <DemoSession account={sandbox.user}><App /></DemoSession>
    </MemoryRouter>
  </>;
}
