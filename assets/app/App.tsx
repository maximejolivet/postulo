import { useCallback, useEffect, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { apiRequest, resetCsrfToken } from './api';
import { Layout } from './components/Layout';
import { ApplicationDetailPage } from './features/ApplicationDetailPage';
import { AgendaPage } from './features/AgendaPage';
import { ApplicationsPage } from './features/ApplicationsPage';
import { DocumentsPage } from './features/DocumentsPage';
import { SettingsPage } from './features/SettingsPage';
import { TasksPage } from './features/TasksPage';
import { CompaniesPage, ContactsPage, OffersPage } from './features/resources';
import { DashboardPage } from './pages/DashboardPage';
import { LoginPage } from './pages/LoginPage';
import type { CurrentUser } from './types';

type SessionState = { status: 'loading' } | { status: 'anonymous' } | { status: 'authenticated'; user: CurrentUser };

export function App() {
  const [session, setSession] = useState<SessionState>({ status: 'loading' });

  useEffect(() => {
    apiRequest<CurrentUser>('/api/me')
      .then((user) => setSession({ status: 'authenticated', user }))
      .catch(() => setSession({ status: 'anonymous' }));
  }, []);

  const handleLogin = useCallback((user: CurrentUser) => setSession({ status: 'authenticated', user }), []);

  const handleLogout = useCallback(() => {
    resetCsrfToken();
    setSession({ status: 'anonymous' });
  }, []);

  if (session.status === 'loading') {
    return (
      <main id="contenu" aria-busy="true" className="grid min-h-screen place-content-center">
        <p className="text-sm text-muted-foreground">Chargement…</p>
      </main>
    );
  }

  if (session.status === 'anonymous') {
    return (
      <Routes>
        <Route path="/connexion" element={<LoginPage onLogin={handleLogin} />} />
        <Route path="*" element={<Navigate to="/connexion" replace />} />
      </Routes>
    );
  }

  return (
    <Routes>
      <Route element={<Layout onLogout={() => void apiRequest('/api/logout', { method: 'POST' }).catch(() => undefined).finally(handleLogout)} userName={session.user.displayName} />}>
        <Route path="/" element={<DashboardPage displayName={session.user.displayName} />} />
        <Route path="/candidatures" element={<ApplicationsPage />} />
        <Route path="/candidatures/:id" element={<ApplicationDetailPage />} />
        <Route path="/entreprises" element={<CompaniesPage />} />
        <Route path="/contacts" element={<ContactsPage />} />
        <Route path="/offres" element={<OffersPage />} />
        <Route path="/taches" element={<TasksPage />} />
        <Route path="/agenda" element={<AgendaPage />} />
        <Route path="/documents" element={<DocumentsPage />} />
        <Route path="/parametres" element={<SettingsPage onAccountDeleted={handleLogout} />} />
      </Route>
      <Route path="/connexion" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
