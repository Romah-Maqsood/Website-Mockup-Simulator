import { lazy, Suspense } from 'react';
import { AppShell } from './app/AppShell';

// Loaded only when needed, so the simulator doesn't carry it along.
const AdminApp = lazy(() => import('./admin/AdminApp'));
const ClientApp = lazy(() => import('./client/ClientApp'));

const PAGES = [
  { pattern: /^\/admin\/?$/, Page: AdminApp },
  { pattern: /^\/preview\/?$/, Page: ClientApp },
];

export function App() {
  const match = PAGES.find(({ pattern }) => pattern.test(window.location.pathname));
  if (match) {
    return (
      <Suspense fallback={null}>
        <match.Page />
      </Suspense>
    );
  }
  return <AppShell />;
}
