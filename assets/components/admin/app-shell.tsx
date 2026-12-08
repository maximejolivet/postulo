import { useState } from 'react';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Briefcase, Building2, FileText, Handshake, LayoutDashboard, LogOut, Menu, PanelLeft, Settings, ShieldCheck, Users } from 'lucide-react';
import { Button } from '@astryxdesign/core/Button';
import { DropdownMenu, DropdownMenuDivider, DropdownMenuItem } from '@astryxdesign/core/DropdownMenu';
import { Divider } from '@astryxdesign/core/Divider';
import { cn } from '@/lib/utils';

const STORAGE_KEY = 'postulo.sidebar.collapsed';

const NAV = [
  { to: '/', label: 'Tableau de bord', icon: LayoutDashboard, end: true },
  { to: '/candidatures', label: 'Candidatures', icon: Briefcase, end: false },
  { to: '/entreprises', label: 'Entreprises', icon: Building2, end: false },
  { to: '/contacts', label: 'Contacts', icon: Users, end: false },
  { to: '/offres', label: 'Offres', icon: Handshake, end: false },
  { to: '/documents', label: 'Documents', icon: FileText, end: false },
] as const;

const TITLES: Record<string, string> = {
  '/': 'Aujourd’hui',
  '/candidatures': 'Candidatures',
  '/entreprises': 'Entreprises',
  '/contacts': 'Contacts',
  '/offres': 'Offres',
  '/documents': 'Documents',
  '/admin': 'Administration',
  '/parametres': 'Paramètres',
};

function readCollapsed(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function writeCollapsed(value: boolean): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, value ? '1' : '0');
  } catch {
    // Stockage indisponible (navigation privée, données bloquées) : la préférence n'est simplement pas gardée.
  }
}

interface AppShellProps {
  onLogout: () => void;
  userName: string;
  isAdmin: boolean;
}

/**
 * Coque de l'application (structure reprise du gabarit MIT, voir NOTICE.md) : barre latérale repliable
 * en mode icônes, en-tête avec bascule, menu utilisateur. L'élément actif porte une barre et le gras.
 */
export function AppShell({ onLogout, userName, isAdmin }: AppShellProps) {
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const location = useLocation();
  const title = TITLES[location.pathname] ?? (location.pathname.startsWith('/candidatures/') ? 'Candidature' : 'Postulo');

  function toggle() {
    setCollapsed((current) => {
      writeCollapsed(!current);
      return !current;
    });
  }

  // Les liens du tiroir mobile ignorent le mode replié (préférence de bureau).
  const linkClass = ({ isActive }: { isActive: boolean }) =>
    cn(
      'flex h-10 w-full items-center justify-start gap-2.5 rounded-sm border-l-2 px-3 text-sm text-foreground transition-colors hover:bg-accent',
      collapsed && 'justify-center px-0',
      isActive ? 'border-primary font-semibold text-foreground' : 'border-transparent text-muted-foreground',
    );
  const drawerLinkClass = ({ isActive }: { isActive: boolean }) =>
    cn(
      'flex h-10 w-full items-center justify-start gap-2.5 rounded-sm border-l-2 px-3 text-sm text-foreground transition-colors hover:bg-accent',
      isActive ? 'border-primary font-semibold text-foreground' : 'border-transparent text-muted-foreground',
    );

  return (
    <div className="grid min-h-screen md:grid-cols-[auto_1fr]">
      <a href="#contenu" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-card focus:px-4 focus:py-2">
        Aller au contenu
      </a>

      <aside
        id="sidebar-toggle-target"
        aria-label="Barre latérale"
        className={cn('hidden flex-col gap-4 border-r border-border bg-background px-3 py-4 transition-[width] md:sticky md:top-0 md:flex md:h-screen', collapsed ? 'md:w-16' : 'md:w-60')}
      >
        <div className={cn('flex items-center gap-2 px-2', collapsed && 'justify-center px-0')}>
          <span className={cn('font-heading text-xl font-semibold tracking-tight', collapsed && 'sr-only')}>Postulo</span>
        </div>
        <nav aria-label="Navigation principale" className="-mx-1">
          <ul className="grid gap-0.5">
            {NAV.map((item) => (
              <li key={item.to} className="shrink-0">
                <NavLink to={item.to} end={item.end} className={linkClass} title={collapsed ? item.label : undefined}>
                  <item.icon className="size-4 shrink-0" aria-hidden="true" />
                  <span className={cn(collapsed && 'sr-only')}>{item.label}</span>
                </NavLink>
              </li>
            ))}
            {isAdmin && (
              <li className="shrink-0">
                <NavLink to="/admin" className={linkClass} title={collapsed ? 'Administration' : undefined}>
                  <ShieldCheck className="size-4 shrink-0" aria-hidden="true" />
                  <span className={cn(collapsed && 'sr-only')}>Administration</span>
                </NavLink>
              </li>
            )}
          </ul>
        </nav>
        <div className="mt-auto">
          <NavLink to="/parametres" className={linkClass} title={collapsed ? 'Paramètres' : undefined}>
            <Settings className="size-4 shrink-0" aria-hidden="true" />
            <span className={cn(collapsed && 'sr-only')}>Paramètres</span>
          </NavLink>
        </div>
      </aside>

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-10 flex h-14 items-center gap-2 border-b border-border bg-background/90 px-4 backdrop-blur md:px-6">
          <div className="md:hidden">
            <Button variant="ghost" isIconOnly icon={<Menu />} onClick={() => setDrawerOpen(true)} label="Ouvrir la navigation" aria-haspopup="dialog" />
          </div>
          <div className="hidden md:block">
            <Button variant="ghost" isIconOnly icon={<PanelLeft />} onClick={toggle} aria-expanded={!collapsed} aria-controls="sidebar-toggle-target" label={collapsed ? 'Afficher la barre latérale' : 'Réduire la barre latérale'} />
          </div>
          <div className="mx-1 hidden h-4 md:block">
            <Divider orientation="vertical" />
          </div>
          <p className="text-sm font-medium" aria-current="page">
            {title}
          </p>
          <div className="ml-auto flex items-center gap-2">
            <DropdownMenu alignment="end" menuWidth={224} button={{ label: userName, variant: 'ghost', 'aria-label': `Menu du compte de ${userName}` }}>
              <DropdownMenuItem icon={Settings} label="Paramètres" onClick={() => navigate('/parametres')} />
              {isAdmin && <DropdownMenuItem icon={ShieldCheck} label="Administration" onClick={() => navigate('/admin')} />}
              <DropdownMenuDivider />
              <DropdownMenuItem icon={LogOut} label="Se déconnecter" onClick={onLogout} />
            </DropdownMenu>
          </div>
        </header>
        <Dialog isOpen={drawerOpen} onOpenChange={setDrawerOpen} position={{ top: 0, bottom: 0, start: 0 }} width="min(18rem, 85vw)" maxHeight="100dvh" padding={5}>
            <DialogHeader title="Postulo" onOpenChange={setDrawerOpen} />
            <nav aria-label="Navigation mobile" onClick={() => setDrawerOpen(false)}>
              <ul className="mt-4 grid w-full gap-0.5">
                {NAV.map((item) => (
                  <li key={item.to}>
                    <NavLink to={item.to} end={item.end} className={drawerLinkClass}>
                      <item.icon className="size-4 shrink-0" aria-hidden="true" />
                      <span>{item.label}</span>
                    </NavLink>
                  </li>
                ))}
                {isAdmin && (
                  <li>
                    <NavLink to="/admin" className={drawerLinkClass}>
                      <ShieldCheck className="size-4 shrink-0" aria-hidden="true" />
                      <span>Administration</span>
                    </NavLink>
                  </li>
                )}
                <li>
                  <NavLink to="/parametres" className={drawerLinkClass}>
                    <Settings className="size-4 shrink-0" aria-hidden="true" />
                    <span>Paramètres</span>
                  </NavLink>
                </li>
              </ul>
            </nav>
        </Dialog>
        <main id="contenu" className="mx-auto w-full max-w-12xl pl-4 pr-4 py-6 md:pl-8 md:pr-8 md:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
