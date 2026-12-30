import { createElement } from 'react';
import { Building2, ShieldCheck, UserRound, ChartNoAxesCombined } from 'lucide-react';
import './demo.css';

const entries = [
  ['citizen', 'Citizen', UserRound], ['admin', 'Admin', ShieldCheck],
  ['department', 'Department', Building2], ['senior_authority', 'Senior authority', ChartNoAxesCombined],
];

export default function DemoLinks() {
  return <section className="demo-links" aria-labelledby="demo-title">
    <h3 id="demo-title">Explore PublicEye</h3>
    <p>Try a role with sample data. No account needed.</p>
    <div>{entries.map(([key, name, Icon]) =>
      <a key={key} href={'/demo?role=' + key}>{createElement(Icon, { size: 18 })}{name}</a>)}</div>
  </section>;
}
