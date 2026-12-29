import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import AuthLayout from '../layouts/AuthLayout';
import { Email, Password } from '../components/Fields';
import api from '../api/axios';

export default function Recovery({ reset }) {
  const { config, logout, user } = useAuth();
  const { hash } = useLocation();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  async function submit(e) {
    e.preventDefault();
    const fields = Object.fromEntries(new FormData(e.currentTarget));
    if (reset && fields.password !== fields.confirmPassword) return setError('Passwords do not match.');
    setBusy(true);
    setError('');
    try {
      const result = reset ? await api.post('/auth/forgot-password/reset', {
        token: hash.slice(1), new_password: fields.password, confirmPassword: fields.confirmPassword,
      }) : await api.post('/auth/forgot-password/request', fields);
      if (reset) {
        window.history.replaceState(null, '', location.pathname);
        if (user) logout();
      }
      setMessage(result.data.message);
    } catch (err) {
      setError(err.response?.data?.detail || 'Couldn’t reach the server. Please try again.');
    } finally { setBusy(false); }
  }

  return <AuthLayout title={reset ? 'Choose a new password' : 'Reset your password'}
    intro={reset ? 'Use at least 8 characters.' : 'Enter your account email to request a reset link.'}>
    {message ? <p className="success" role="status">{message}</p> :
      !config?.passwordRecovery ? <p role="status">{config ? 'Password recovery is unavailable.' : 'Checking recovery options?'}</p> :
      <form className="stack" onSubmit={submit}>
        {reset ? <><Password /><Password confirm /></> : <Email />}
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn primary" disabled={busy}>{busy ? 'Please wait…' : reset ? 'Save password' : 'Send reset link'}</button>
      </form>}
    <Link className="link" to="/login">Back to sign in</Link>
  </AuthLayout>;
}
