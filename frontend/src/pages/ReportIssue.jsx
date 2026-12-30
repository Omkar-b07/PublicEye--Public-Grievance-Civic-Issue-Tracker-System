import { inDemo } from '../demo/mode';
import { useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Send } from 'lucide-react';
import MapComponent from '../components/MapComponent';
import ImageUploader from '../components/ImageUploader';
import { Action, PageHeader } from '../components/UI';
import { createIssue } from '../api/issuesApi';
import { categories } from '../utils/categories';

export default function ReportIssue() {
  const [params] = useSearchParams();
  const category = params.get('category');
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [image, setImage] = useState(null);
  const [position, setPosition] = useState(inDemo ? { lat: 19.07, lng: 72.87 } : null);
  const [address, setAddress] = useState('');
  const addressVersion = useRef(0);
  function selectPosition(next) {
    addressVersion.current++;
    setPosition(next);
  }

  async function lookup() {
    const version = addressVersion.current;
    try {
      const response = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${position.lat}&lon=${position.lng}&zoom=18`);
      const data = await response.json();
      if (!data.display_name) throw new Error();
      if (version === addressVersion.current) setAddress(data.display_name);
    } catch { toast.error('Couldn’t find an address. You can enter it manually.'); }
  }

  async function submit(e) {
    e.preventDefault();
    if (!position) return toast.error('Select a location on the map.');
    const data = new FormData(e.currentTarget);
    data.set('latitude', position.lat);
    data.set('longitude', position.lng);
    if (image) data.set('image', image);
    setLoading(true);
    try {
      await createIssue(data);
      toast.success('Report submitted for review');
      navigate('/dashboard');
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Couldn’t submit report. Please try again.');
    } finally { setLoading(false); }
  }
  return <>
    <PageHeader title="Report an issue" subtitle="Describe the problem and pin its location for the review team." />
    <form className="stack" onSubmit={submit}>
      <div className="columns">
        <section className="panel pad stack">
          <h2>Issue details</h2>
          <label>Issue title<input name="title" required maxLength={160} placeholder="E.g. Broken streetlight near a crossing" /></label>
          <label>Category<select name="category" required defaultValue={categories.includes(category) ? category : categories[0]}>{categories.map(c => <option key={c}>{c}</option>)}</select></label>
          <fieldset><legend>Priority</legend><div className="choices">
            {['Low', 'Medium', 'High'].map(p => <label key={p}><input type="radio" name="priority"
              value={p.toUpperCase()} defaultChecked={p === 'Medium'} />{p}</label>)}
          </div></fieldset>
          <label>Description<textarea name="description" rows="4" required maxLength={3000} placeholder="What happened and who is affected?" /></label>
          <ImageUploader selectedImage={image} onImageChange={setImage} />
        </section>
        <section className="panel pad stack">
          <h2>Location</h2>
          <p>{inDemo ? "A sample pin is ready. Use fictional details only." : "Select the spot on the map, use your location or pan with the arrow keys and pin the centre."}</p>
          <MapComponent onLocationSelect={selectPosition} selectedPosition={position} />
          <div className="row between wrap"><small role="status">{position ? `${position.lat.toFixed(5)}, ${position.lng.toFixed(5)}` : 'No location selected'}</small>
            {!inDemo && position && <Action className="link" run={lookup}>Look up address</Action>}</div>
          <label>Address or landmark (optional)<textarea name="address" maxLength={500} value={address} rows={2}
            onChange={e => { addressVersion.current++; setAddress(e.target.value); }} /></label>
        </section>
      </div>
      <div className="row end"><button className="btn primary" disabled={loading}><Send size={17} />{loading ? 'Submitting…' : 'Submit report'}</button></div>
    </form>
  </>;
}
