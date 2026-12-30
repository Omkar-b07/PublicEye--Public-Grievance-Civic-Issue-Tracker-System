import { useState } from 'react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { Dialog } from './UI';
import { Email, Name, PhoneField } from './Fields';

export default function EditProfileModal({ onClose }) {
  const { user, updateProfile } = useAuth();
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  async function save(e) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    setSaving(true);
    try {
      await updateProfile({ name: data.get('name'), phone: data.get('phone') });
      toast.success('Profile updated');
      onClose();
    } catch (err) {
      setError(err.response?.data?.detail || 'Couldn’t save changes.');
    } finally { setSaving(false); }
  }
  return <Dialog title="Profile settings" close={onClose}>
    <form className="stack" onSubmit={save}>
      <Name value={user.name} /><Email value={user.email} /><PhoneField value={user.phone} />
      {error && <p className="error" role="alert">{error}</p>}
      <div className="row end"><button type="button" className="btn" onClick={onClose}>Cancel</button>
        <button className="btn primary" disabled={saving}>{saving ? 'Saving…' : 'Save changes'}</button></div>
    </form>
  </Dialog>;
}
