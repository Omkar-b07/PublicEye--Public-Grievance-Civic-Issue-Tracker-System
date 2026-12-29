import { LoaderCircle } from 'lucide-react';

export default function Loader({ text = 'Loading reports…' }) {
  return <div className="state" role="status"><LoaderCircle className="spin" />{text}</div>;
}
