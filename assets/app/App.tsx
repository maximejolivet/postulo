import { useCallback, useEffect, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { apiRequest } from './api';
import { DashboardPage } from './pages/DashboardPage';
import { LoginPage } from './pages/LoginPage';
import type { CurrentUser } from './types';

type SessionState =
  | { status: 'loading' }
  | { status: 'anonymous' }
  | { status: 'authenticated'; user: CurrentUser };

export function App() {
  const [session, setSession] = useState<SessionState>({ status: 'loading' });

  useEffect(() => {
    apiRequest<CurrentUser>('/api/me')
      .then((user) => setSession({ status: 'authenticated', user }))
      .catch(() => setSession({ status: 'anonymous' }));
  }, []);

  const handleLogin = useCallback((user: CurrentUser) => setSession({ status: 'authenticated', user }), []);
  const handleLogout = useCallback(() => setSession({ status: 'anonymous' }), []);

  if (session.status === 'loading') {
    return (
      <main id="contenu" aria-busy="true">
        <p>Chargement…</p>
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
      <Route path="/" element={<DashboardPage user={session.user} onLogout={handleLogout} />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
