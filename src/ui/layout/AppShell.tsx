import { BookOpen, Crosshair, UserPlus, Users } from 'lucide-react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { SETTING_INFO } from '@rules/index';

const NAV_ITEMS = [
  { to: '/', label: 'Personagens', icon: Users, end: true },
  { to: '/creator', label: 'Criador', icon: UserPlus, end: false },
  { to: '/compendium', label: 'Compêndio', icon: BookOpen, end: false },
  { to: '/combat', label: 'Combate', icon: Crosshair, end: false },
] as const;

export function AppShell() {
  return (
    <div className="app-shell">
      <header className="app-header">
        <Link to="/" className="brand-link" aria-label="RED_Deck Página Inicial">
          <span className="brand-mark" aria-hidden="true">
            RD
          </span>
          <span className="brand-title">
            <span className="brand-name">
              RED<span>_Deck</span>
            </span>
            <span className="brand-sub">{SETTING_INFO.yearLabel}</span>
          </span>
        </Link>

        <span className="header-setting-tag">2077</span>
      </header>

      <div className="app-body">
        <aside className="app-sidebar" aria-label="Navegação principal">
          <nav className="sidebar-nav">
            {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}
              >
                <Icon size={18} aria-hidden="true" />
                <span>{label}</span>
              </NavLink>
            ))}
          </nav>

          <div className="sidebar-footer">
            <span className="sidebar-footer-title">Cyberpunk RED</span>
            <span className="sidebar-footer-sub">{SETTING_INFO.yearLabel}</span>
          </div>
        </aside>

        <main className="app-main">
          <Outlet />
        </main>
      </div>

      <nav className="mobile-nav" aria-label="Navegação mobile">
        {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) => `mobile-nav-item${isActive ? ' active' : ''}`}
          >
            <Icon size={19} aria-hidden="true" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
