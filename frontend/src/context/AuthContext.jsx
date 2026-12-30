import { createContext, useContext, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import api from '../api/axios';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(() => Boolean(localStorage.getItem('token')));
  const [unavailable, setUnavailable] = useState(false);
  const [config, setConfig] = useState(null);

  function logout() {
    localStorage.removeItem('token');
    toast.remove();
    window.google?.accounts?.id?.disableAutoSelect();
    setUser(null);
    setUnavailable(false);
  }

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    api.get('/auth/config', { signal }).then(r => setConfig(r.data)).catch(() => {
      if (!signal.aborted) setConfig({});
    });
    if (localStorage.getItem('token')) {
      api.get('/auth/me', { signal }).then(r => setUser(r.data)).catch(error => {
        if (signal.aborted) return;
        if (error.response?.status === 401) logout();
        else setUnavailable(true);
      }).finally(() => { if (!signal.aborted) setLoading(false); });
    }
    const sync = event => { if (!event.key || event.key === 'token') window.location.reload(); };
    window.addEventListener('storage', sync);
    const interceptor = api.interceptors.response.use(null, error => {
      if (error.response?.status === 401 && error.config.headers.Authorization === `Bearer ${localStorage.getItem('token')}`) logout();
      return Promise.reject(error);
    });
    return () => {
      controller.abort();
      window.removeEventListener('storage', sync);
      api.interceptors.response.eject(interceptor);
    };
  }, []);

  async function login(method, fields) {
    const { data } = await api.post(`/auth/${method}`, fields);
    localStorage.setItem('token', data.access_token);
    setUser(data.user);
  }

  async function updateProfile(fields) {
    const { data } = await api.put('/auth/me', fields);
    setUser(data);
  }

  if (unavailable) return <main className="state" role="alert">Unable to check your session.
    <button className="btn" onClick={() => location.reload()}>Retry</button>
    <button className="link" onClick={logout}>Log out</button>
  </main>;
  return <AuthContext.Provider value={{ user, loading, login, logout, updateProfile, config }}>
    {children}
  </AuthContext.Provider>;
}

export function DemoSession({ children, account }) {
  const [user, setUser] = useState(account);
  return <AuthContext.Provider value={{
    user, demo: true, loading: false, config: {},
    logout: () => window.location.replace('/login'),
    updateProfile: async fields => setUser(current => ({ ...current, ...fields })),
  }}>{children}</AuthContext.Provider>;
}
