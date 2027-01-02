import React, { useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  Activity,
  Award,
  BarChart3,
  Calendar,
  ClipboardCheck,
  DollarSign,
  FileText,
  FolderKanban,
  Globe,
  Home,
  Image,
  Landmark,
  LogOut,
  Menu,
  PieChart,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { usePendingCounts } from '../hooks/usePendingCounts';
import { canSeeModuleInAdmin } from '../lib/permissions';
import { ROLE_LABELS, type ModuleKey } from '../types/domain';

interface NavItem {
  to: string;
  label: string;
  module: ModuleKey;
  icon: React.ComponentType<{ className?: string }>;
  group: 'Principal' | 'Social' | 'Economía' | 'Gobernanza';
}

const NAV_ITEMS: NavItem[] = [
  { to: '/panel', label: 'Panel Principal', module: 'dashboard', icon: Home, group: 'Principal' },
  { to: '/socios', label: 'Socios', module: 'socios', icon: Users, group: 'Social' },
  { to: '/solicitudes', label: 'Solicitudes de Alta', module: 'solicitudes', icon: UserPlus, group: 'Social' },
  { to: '/calendario', label: 'Calendario', module: 'calendario', icon: Calendar, group: 'Social' },
  { to: '/actividades', label: 'Actividades', module: 'actividades', icon: Activity, group: 'Social' },
  { to: '/inscripciones', label: 'Inscripciones', module: 'inscripciones', icon: ClipboardCheck, group: 'Social' },
  { to: '/galeria', label: 'Galería Pública', module: 'galeria', icon: Image, group: 'Social' },
  { to: '/web-contenido', label: 'Contenido Web', module: 'web_contenido', icon: FileText, group: 'Social' },
  { to: '/contabilidad', label: 'Contabilidad', module: 'contabilidad', icon: Landmark, group: 'Economía' },
  { to: '/ingresos', label: 'Ingresos', module: 'ingresos', icon: TrendingUp, group: 'Economía' },
  { to: '/gastos', label: 'Gastos', module: 'gastos', icon: TrendingDown, group: 'Economía' },
  { to: '/subvenciones', label: 'Subvenciones', module: 'subvenciones', icon: Award, group: 'Economía' },
  { to: '/presupuestos', label: 'Presupuestos', module: 'presupuestos', icon: PieChart, group: 'Economía' },
  { to: '/categorias', label: 'Categorías', module: 'categorias', icon: FolderKanban, group: 'Gobernanza' },
  { to: '/documentacion', label: 'Documentación', module: 'documentacion', icon: FileText, group: 'Gobernanza' },
  { to: '/informes', label: 'Informes', module: 'informes', icon: BarChart3, group: 'Gobernanza' },
  { to: '/usuarios', label: 'Usuarios y Roles', module: 'usuarios', icon: UserCheck, group: 'Gobernanza' },
  { to: '/auditoria', label: 'Auditoría', module: 'auditoria', icon: ShieldCheck, group: 'Gobernanza' },
];

const GROUPS: NavItem['group'][] = ['Principal', 'Social', 'Economía', 'Gobernanza'];

export function Layout() {
  const { profile, signOut } = useAuth();
  const { pendingSolicitudes, pendingUsuarios, pendingInscripciones, totalPending } = usePendingCounts();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();

  const visibleItems = NAV_ITEMS.filter((item) => canSeeModuleInAdmin(profile?.role, item.module));

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col bg-forest-950 text-earth-100">
      <div className="flex items-center justify-between border-b border-forest-800 px-5 py-5">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-earth-50/95 p-1 shadow-sm ring-1 ring-earth-300/40">
            <img
              src="/images/logo-casino.png"
              alt="Centro Cultural Casino España"
              className="h-full w-full object-contain"
            />
          </div>
          <div>
            <p className="font-display text-xl font-semibold tracking-wide text-earth-50">
              Casino España
            </p>
            <p className="text-[11px] uppercase tracking-widest text-earth-300">
              Centro Cultural
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="rounded-lg p-1 text-forest-300 hover:bg-forest-900 lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-5">
        {GROUPS.map((group) => {
          const items = visibleItems.filter((i) => i.group === group);
          if (items.length === 0) return null;
          return (
            <div key={group}>
              <p className="mb-1.5 px-3 text-[10px] font-bold uppercase tracking-widest text-forest-400">
                {group}
              </p>
              <div className="space-y-0.5">
                {items.map((item) => {
                  const Icon = item.icon;
                  const badgeCount =
                    item.module === 'solicitudes'
                      ? pendingSolicitudes
                      : item.module === 'usuarios'
                        ? pendingUsuarios
                        : item.module === 'inscripciones'
                          ? pendingInscripciones
                          : 0;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.to === '/panel'}
                      onClick={() => setSidebarOpen(false)}
                      className={({ isActive }) =>
                        `flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm font-medium transition ${
                          isActive
                            ? 'bg-forest-800 text-earth-100 shadow-sm ring-1 ring-earth-400/20'
                            : 'text-forest-200 hover:bg-forest-900/70 hover:text-earth-50'
                        }`
                      }
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        <Icon className="h-4 w-4 shrink-0 text-earth-300" />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {badgeCount > 0 && (
                        <span className="inline-flex h-5 min-w-[1.25rem] shrink-0 items-center justify-center rounded-full bg-red-600 px-1.5 text-[11px] font-bold leading-none text-white">
                          {badgeCount}
                        </span>
                      )}
                    </NavLink>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      <div className="border-t border-forest-800 p-4 space-y-2">
        <NavLink
          to="/"
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-forest-900/70 px-3 py-2 text-xs font-semibold text-earth-200 transition hover:bg-forest-800"
        >
          <Globe className="h-4 w-4" />
          Ver web pública
        </NavLink>
        <div className="rounded-xl bg-forest-900/80 px-3 py-2.5">
          <p className="truncate text-sm font-semibold text-earth-50">
            {profile?.displayName || profile?.email}
          </p>
          <p className="mt-0.5 flex items-center gap-1.5 text-xs text-earth-300">
            <DollarSign className="hidden h-3 w-3" />
            {profile ? ROLE_LABELS[profile.role] : ''}
          </p>
        </div>
        <button
          type="button"
          onClick={signOut}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-forest-700 px-3 py-2 text-xs font-semibold text-earth-200 transition hover:bg-forest-900"
        >
          <LogOut className="h-4 w-4" />
          Cerrar sesión
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-earth-50">
      {/* Desktop sidebar */}
      <aside className="hidden w-72 shrink-0 lg:block">{renderSidebarContent()}</aside>

      {/* Mobile drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-forest-950/60"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[85vw]">{renderSidebarContent()}</aside>
        </div>
      )}

      {/* Main area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-earth-200 bg-earth-50/90 px-4 py-3 backdrop-blur-md lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="relative rounded-xl border border-earth-300 bg-white p-2 text-forest-900 lg:hidden"
              aria-label="Abrir menú"
            >
              <Menu className="h-5 w-5" />
              {totalPending > 0 && (
                <span className="absolute -right-1.5 -top-1.5 inline-flex h-4 min-w-[1rem] items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold leading-none text-white">
                  {totalPending}
                </span>
              )}
            </button>
            <span className="font-display text-xl font-semibold text-forest-950 lg:hidden">
              CasinoEspaña
            </span>
          </div>
          <NavLink
            to="/"
            className="inline-flex items-center gap-2 rounded-xl border border-earth-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-forest-900 shadow-sm transition hover:bg-earth-100"
          >
            <Globe className="h-3.5 w-3.5 text-forest-700" />
            Ir a la web pública
          </NavLink>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6 lg:p-8">
          <div key={location.pathname} className="animate-page-enter">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
