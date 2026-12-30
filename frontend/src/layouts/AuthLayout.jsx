import { AuthFrame } from '../civic/CivicUI';

export default function AuthLayout({ title, intro, extra, children }) {
  return <AuthFrame extra={extra}>
    <h2>{title}</h2>
    <p className="muted">{intro}</p>
    {children}
  </AuthFrame>;
}
