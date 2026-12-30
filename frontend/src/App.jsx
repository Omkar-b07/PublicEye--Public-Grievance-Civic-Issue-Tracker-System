import { lazy, Suspense } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { useAuth } from './context/AuthContext';
import { home } from './utils/roles';
import MainLayout from './layouts/MainLayout';
import Loader from './components/Loader';
import Recovery from './pages/Recovery';
import Login from './pages/Login';
import Signup from './pages/Signup';

const Dashboard = lazy(() => import('./pages/Dashboard'));
const ReportIssue = lazy(() => import('./pages/ReportIssue'));
const IssueDetail = lazy(() => import('./pages/IssueDetail'));
const Admin = lazy(() => import('./pages/Admin'));
const Department = lazy(() => import('./pages/Department'));
const SeniorAuthority = lazy(() => import('./pages/SeniorAuthority'));

function App() {
  const { user, loading } = useAuth();
  const { pathname } = useLocation();
  if (loading) return <Loader text="Restoring your session…" />;
  const role = user?.role;
  const redirect = <Navigate to={home[role] || '/login'} replace />;
  return <>
    {import.meta.env.DEV && import.meta.env.VITE_PUBLIC_EYE_DEMO === 'true' &&
      <div style={{ background: '#12304a', color: 'white', textAlign: 'center', padding: 4, fontSize: 13 }}>
        Local demo · Fictional reports · Illustrative photos from other locations
      </div>}
    <Toaster position="bottom-center" toastOptions={{ duration: 3000 }} />
    <Suspense fallback={<Loader text="Opening page…" />}>
      <Routes>
        <Route path="/reset-password" element={<Recovery reset />} />
        <Route path="/forgot-password" element={<Recovery />} />
        {!user && <>
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
        </>}
        {user && <Route element={<MainLayout />}>
          {role === 'citizen' && <>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/report" element={<ReportIssue />} />
          </>}
          <Route path="/issue/:id" element={<IssueDetail key={pathname} />} />
          {role === 'admin' && <Route path="/admin" element={<Admin />} />}
          {role === 'department' && <Route path="/department" element={<Department />} />}
          {role === 'senior_authority' && <Route path="/senior-authority" element={<SeniorAuthority />} />}
        </Route>}
        <Route path="*" element={redirect} />
      </Routes>
    </Suspense>
  </>;
}
export default App;
