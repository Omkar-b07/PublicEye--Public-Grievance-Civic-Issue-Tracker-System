import { AuthFrame } from '../civic/CivicUI';

export default function AuthLayout({ title, intro, children }) {
  return <AuthFrame>
    <h2>{title}</h2>
    <p className="muted">{intro}</p>
    {children}
  </AuthFrame>;
}
