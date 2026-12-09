import { useCallback, useEffect, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { apiRequest, resetCsrfToken } from './api';
import { applyTheme, type ThemeChoice } from '@/lib/theme';
import { AppShell } from '@/components/admin/app-shell';
import { ApplicationDetailPage } from './features/ApplicationDetailPage';
import { ApplicationsPage } from './features/ApplicationsPage';
import { AdminPage } from './features/AdminPage';
import { DocumentsPage } from './features/DocumentsPage';
import { SettingsPage } from './features/SettingsPage';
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

  const themeMode = session.status === 'authenticated' ? (session.user.theme as ThemeChoice) : 'system';
  useEffect(() => applyTheme(themeMode), [themeMode]);

  /** Applique tout de suite le thème, puis l'enregistre ; en cas d'échec, revient à l'ancien choix. */
  const changeTheme = useCallback(
    async (theme: ThemeChoice) => {
      if (session.status !== 'authenticated') return;
      const previous = session.user;
      setSession({ status: 'authenticated', user: { ...previous, theme } });
      try {
        await apiRequest('/api/account/preferences', { method: 'PATCH', body: { theme } });
      } catch {
        setSession({ status: 'authenticated', user: previous });
      }
    },
    [session],
  );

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
      <Route element={<AppShell onLogout={() => void apiRequest('/api/logout', { method: 'POST' }).catch(() => undefined).finally(handleLogout)} userName={session.user.displayName} theme={session.user.theme as ThemeChoice} onThemeChange={(theme) => void changeTheme(theme)} isAdmin={session.user.isAdmin} />}>
        <Route path="/" element={<DashboardPage displayName={session.user.displayName} />} />
        <Route path="/candidatures" element={<ApplicationsPage />} />
        <Route path="/candidatures/:id" element={<ApplicationDetailPage />} />
        <Route path="/entreprises" element={<CompaniesPage />} />
        <Route path="/contacts" element={<ContactsPage />} />
        <Route path="/offres" element={<OffersPage />} />
        <Route path="/documents" element={<DocumentsPage />} />
        <Route path="/admin" element={session.user.isAdmin ? <AdminPage /> : <Navigate to="/" replace />} />
        <Route path="/parametres" element={<SettingsPage onAccountDeleted={handleLogout} user={session.user} onPreferencesChanged={(user) => setSession({ status: 'authenticated', user })} />} />
      </Route>
      <Route path="/connexion" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
