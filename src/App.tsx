import { lazy, Suspense } from 'react';
import { AppShell } from './app/AppShell';

// Loaded only when needed, so the simulator doesn't carry it along.
const AdminApp = lazy(() => import('./admin/AdminApp'));

export function App() {
  if (/^\/admin\/?$/.test(window.location.pathname)) {
    return (
      <Suspense fallback={null}>
        <AdminApp />
      </Suspense>
    );
  }
  return <AppShell />;
}
