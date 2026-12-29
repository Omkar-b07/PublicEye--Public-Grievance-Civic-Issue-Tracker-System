import { label } from '../utils/reports';

export default function StatusBadge({ status }) {
  return <span className={`badge ${status}`}>{label(status)}</span>;
}
