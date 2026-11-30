import { useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { Briefcase, Building2, CalendarDays, CheckSquare, ChevronsUpDown, FileText, Handshake, LayoutDashboard, LogOut, Menu, PanelLeft, Settings, ShieldCheck, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Separator } from '@/components/ui/separator';
import { cn } from '@/lib/utils';

const STORAGE_KEY = 'postulo.sidebar.collapsed';

const NAV = [
  { to: '/', label: 'Tableau de bord', icon: LayoutDashboard, end: true },
  { to: '/candidatures', label: 'Candidatures', icon: Briefcase, end: false },
  { to: '/taches', label: 'Tâches', icon: CheckSquare, end: false },
  { to: '/agenda', label: 'Agenda', icon: CalendarDays, end: false },
  { to: '/entreprises', label: 'Entreprises', icon: Building2, end: false },
  { to: '/contacts', label: 'Contacts', icon: Users, end: false },
  { to: '/offres', label: 'Offres', icon: Handshake, end: false },
  { to: '/documents', label: 'Documents', icon: FileText, end: false },
] as const;

const TITLES: Record<string, string> = {
  '/': 'Aujourd’hui',
  '/candidatures': 'Candidatures',
  '/taches': 'Tâches',
  '/agenda': 'Agenda',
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
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const location = useLocation();
  const title = TITLES[location.pathname] ?? (location.pathname.startsWith('/candidatures/') ? 'Candidature' : 'Postulo');
  const initials = userName.split(' ').map((part) => part.charAt(0)).join('').slice(0, 2).toUpperCase();

  function toggle() {
    setCollapsed((current) => {
      writeCollapsed(!current);
      return !current;
    });
  }

  // Les liens du tiroir mobile ignorent le mode replié (préférence de bureau).
  const linkClass = ({ isActive }: { isActive: boolean }) =>
    cn(
      'flex h-10 w-full items-center justify-start gap-2.5 rounded-md border-l-2 px-3 text-sm text-foreground transition-colors hover:bg-accent',
      collapsed && 'justify-center px-0',
      isActive ? 'border-primary bg-accent font-semibold' : 'border-transparent text-muted-foreground',
    );
  const drawerLinkClass = ({ isActive }: { isActive: boolean }) =>
    cn(
      'flex h-10 w-full items-center justify-start gap-2.5 rounded-md border-l-2 px-3 text-sm text-foreground transition-colors hover:bg-accent',
      isActive ? 'border-primary bg-accent font-semibold' : 'border-transparent text-muted-foreground',
    );

  return (
    <div className="grid min-h-screen md:grid-cols-[auto_1fr]">
      <a href="#contenu" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-card focus:px-4 focus:py-2">
        Aller au contenu
      </a>

      <aside
        id="sidebar-toggle-target"
        aria-label="Barre latérale"
        className={cn('hidden flex-col gap-4 border-r border-border bg-card/60 px-3 py-4 transition-[width] md:sticky md:top-0 md:flex md:h-screen', collapsed ? 'md:w-16' : 'md:w-60')}
      >
        <div className={cn('flex items-center gap-2 px-2', collapsed && 'justify-center px-0')}>
          <span className={cn('font-serif text-xl font-semibold tracking-tight', collapsed && 'sr-only')}>Postulo</span>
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
          <Button variant="ghost" size="icon" className="md:hidden" onClick={() => setDrawerOpen(true)} aria-label="Ouvrir la navigation" aria-haspopup="dialog">
            <Menu />
          </Button>
          <Button variant="ghost" size="icon" onClick={toggle} aria-expanded={!collapsed} aria-controls="sidebar-toggle-target" aria-label={collapsed ? 'Afficher la barre latérale' : 'Réduire la barre latérale'} className="hidden md:inline-flex">
            <PanelLeft />
          </Button>
          <Separator orientation="vertical" className="mx-1 hidden h-4 md:block" />
          <p className="text-sm font-medium" aria-current="page">
            {title}
          </p>
          <div className="ml-auto flex items-center gap-2">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="h-10 gap-2 px-2" aria-label={`Menu du compte de ${userName}`}>
                  <span aria-hidden="true" className="grid size-8 place-items-center rounded-md bg-primary font-semibold text-primary-foreground">
                    {initials}
                  </span>
                  <span className="hidden max-w-40 truncate text-sm sm:inline">{userName}</span>
                  <ChevronsUpDown className="size-4 text-muted-foreground" aria-hidden="true" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel className="font-normal text-muted-foreground">{userName}</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <NavLink to="/parametres">
                    <Settings className="size-4" aria-hidden="true" />
                    Paramètres
                  </NavLink>
                </DropdownMenuItem>
                {isAdmin && (
                  <DropdownMenuItem asChild>
                    <NavLink to="/admin">
                      <ShieldCheck className="size-4" aria-hidden="true" />
                      Administration
                    </NavLink>
                  </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={onLogout}>
                  <LogOut className="size-4" aria-hidden="true" />
                  Se déconnecter
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>
        <Dialog open={drawerOpen} onOpenChange={setDrawerOpen}>
          <DialogContent className="left-0 top-0 h-dvh w-72 max-w-[85vw] translate-x-0 translate-y-0 content-start justify-items-stretch rounded-none border-y-0 border-l-0 p-5 text-left md:hidden">
            <DialogTitle className="font-serif text-xl">Postulo</DialogTitle>
            <DialogDescription className="sr-only">Navigation principale</DialogDescription>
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
          </DialogContent>
        </Dialog>
        <main id="contenu" className="mx-auto w-full max-w-6xl px-4 py-6 md:px-8 md:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
