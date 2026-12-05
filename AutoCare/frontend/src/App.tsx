import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { RouterProvider, useRouter } from '@/lib/router';
import Layout from '@/components/Layout';
import AuthPage from '@/pages/AuthPage';
import DashboardPage from '@/pages/DashboardPage';
import VehiclesPage from '@/pages/VehiclesPage';
import VehicleDetailPage from '@/pages/VehicleDetailPage';
import ServicesPage from '@/pages/ServicesPage';
import RemindersPage from '@/pages/RemindersPage';
import ReportsPage from '@/pages/ReportsPage';
import { Spinner } from '@/components/ui';

function Protected({ children }: { children: ReactNode }) {
  const { session, loading } = useAuth();
  const { navigate } = useRouter();

  useEffect(() => {
    if (!loading && !session) navigate('/signin');
  }, [loading, session, navigate]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <Spinner label="Checking your session…" />
      </div>
    );
  }

  if (!session) return null;
  return <>{children}</>;
}

function PublicOnly({ children }: { children: ReactNode }) {
  const { session, loading } = useAuth();
  const { navigate } = useRouter();

  useEffect(() => {
    if (!loading && session) navigate('/dashboard');
  }, [loading, session, navigate]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <Spinner label="Checking your session…" />
      </div>
    );
  }

  if (session) return null;
  return <>{children}</>;
}

function Routes() {
  const { path, params } = useRouter();

  if (path === '/signin' || path === '/signup') {
    return (
      <PublicOnly>
        <AuthPage mode={path === '/signup' ? 'signup' : 'signin'} />
      </PublicOnly>
    );
  }

  return (
    <Protected>
      <Layout>
        {path === '/' && <DashboardPage />}
        {path === '/dashboard' && <DashboardPage />}
        {path === '/vehicles' && <VehiclesPage />}
        {path === '/vehicles/:id' && params.id && <VehicleDetailPage key={params.id} vehicleId={params.id} />}
        {path === '/services' && <ServicesPage />}
        {path === '/reminders' && <RemindersPage />}
        {path === '/reports' && <ReportsPage />}
        {!['/', '/dashboard', '/vehicles', '/services', '/reminders', '/reports'].includes(path) &&
          !(path === '/vehicles/:id' && params.id) && (
            <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
              <h1 className="text-lg font-semibold text-slate-900">Page not found</h1>
              <a href="#/dashboard" className="mt-2 inline-block text-sm text-blue-600 hover:text-blue-700">
                Go to dashboard
              </a>
            </div>
          )}
      </Layout>
    </Protected>
  );
}

export default function App() {
  return (
    <RouterProvider>
      <AuthProvider>
        <Routes />
      </AuthProvider>
    </RouterProvider>
  );
}
