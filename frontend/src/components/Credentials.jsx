import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import GoogleButton from './GoogleButton';
import { Email, Name, Password, PhoneField } from './Fields';

export default function Credentials({ signup }) {
  const { login, config } = useAuth();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function authenticate(method, fields) {
    setBusy(true);
    setError('');
    try {
      await login(method, fields);
    } catch (err) {
      setError(err.response?.data?.detail || 'Unable to connect. Please try again.');
    } finally { setBusy(false); }
  }

  function submit(e) {
    e.preventDefault();
    const fields = Object.fromEntries(new FormData(e.currentTarget));
    if (signup && fields.password !== fields.confirmPassword) return setError('Passwords do not match.');
    authenticate(signup ? 'signup' : 'login', fields);
  }

  return <>
    <form className="stack" onSubmit={submit}>
      {signup && <Name />}
      <Email />
      {signup && <PhoneField />}
      <Password current={!signup} />
      {signup && <Password confirm />}
      {!signup && config?.passwordRecovery &&
        <Link className="link self-end text-sm" to="/forgot-password">Forgot password?</Link>}
      {error && <p className="error" role="alert">{error}</p>}
      <button className="btn primary" disabled={busy}>
        {busy ? 'Please wait…' : signup ? 'Create account' : 'Sign in'}<ArrowRight size={18} />
      </button>
    </form>
    {config?.googleClientId && <GoogleButton clientId={config.googleClientId} busy={busy}
      onCredential={credential => authenticate('google', { credential })} />}
  </>;
}
