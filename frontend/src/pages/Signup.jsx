import { Link } from 'react-router-dom';
import AuthLayout from '../layouts/AuthLayout';
import Credentials from '../components/Credentials';

export default function Signup() {
  return <AuthLayout title="Create your account" intro="Sign up to report and track local issues.">
    <Credentials signup />
    <p className="auth-switch">Already have an account? <Link className="link" to="/login">Sign in</Link></p>
  </AuthLayout>;
}
