import DemoLinks from '../demo/DemoLinks';
import { Link } from 'react-router-dom';
import AuthLayout from '../layouts/AuthLayout';
import Credentials from '../components/Credentials';

export default function Login() {
  return <AuthLayout extra={<DemoLinks />} title="Welcome back" intro="Sign in to your PublicEye account.">
    <Credentials />
    <p className="auth-switch">New to PublicEye? <Link className="link" to="/signup">Create an account</Link></p>
  </AuthLayout>;
}
