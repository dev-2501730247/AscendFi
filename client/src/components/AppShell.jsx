import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeftRight,
  ChartNoAxesCombined,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  ShieldCheck,
  Target,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useBudgetNotifications } from '../hooks/useBudgetNotifications';
import { Avatar } from './Avatar';
import { BotanicalSprig } from './BotanicalSprig';
import { InlineLoader } from './Loading';
import { Logo } from './Logo';

const primaryNav = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/transactions', label: 'Transactions', icon: ArrowLeftRight },
  { to: '/budgets', label: 'Budgets', icon: Target },
  { to: '/analytics', label: 'Analytics', icon: ChartNoAxesCombined },
  { to: '/settings', label: 'Settings', icon: Settings },
];

const navClass = ({ isActive }) => `nav-link${isActive ? ' is-active' : ''}`;

const SIDEBAR_STORAGE_KEY = 'ascendfi-sidebar-collapsed';

const getInitialCollapsed = () => {
  try {
    return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true';
  } catch (error) {
    return false;
  }
};

export const AppShell = () => {
  const { user, isAdmin, logout } = useAuth();
  const { toast } = useToast();
  useBudgetNotifications();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(getInitialCollapsed);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!mobileOpen) return undefined;

    const handleEscape = (event) => {
      if (event.key === 'Escape') setMobileOpen(false);
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleEscape);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleEscape);
    };
  }, [mobileOpen]);

  const toggleCollapsed = () => {
    setCollapsed((current) => {
      const next = !current;
      try {
        window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
      } catch (error) {
        // The sidebar still collapses when storage is unavailable.
      }
      return next;
    });
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    await logout();
    toast.success('You have been signed out.');
    navigate('/login', { replace: true });
  };

  return (
    <div className={`app-shell${collapsed ? ' is-sidebar-collapsed' : ''}`}>
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>

      <header className="mobile-topbar">
        <button
          type="button"
          className="icon-btn"
          onClick={() => setMobileOpen(true)}
          aria-label="Open navigation"
          aria-controls="app-sidebar"
          aria-expanded={mobileOpen}
        >
          <Menu size={21} aria-hidden="true" />
        </button>
        <Link to="/dashboard" className="mobile-topbar__brand" aria-label="AscendFi dashboard">
          <Logo compact />
        </Link>
        <Link
          to="/settings"
          className="mobile-topbar__avatar"
          aria-label="Open profile settings"
        >
          <Avatar name={user?.name} size="sm" />
        </Link>
      </header>

      {mobileOpen && (
        <button
          type="button"
          className="sidebar-backdrop"
          onClick={() => setMobileOpen(false)}
          aria-label="Close navigation"
        />
      )}

      <aside
        id="app-sidebar"
        className={`sidebar${mobileOpen ? ' is-open' : ''}${
          collapsed ? ' is-collapsed' : ''
        }`}
        aria-label="Main navigation"
      >
        <div className="sidebar__brand-row">
          <Link
            to="/dashboard"
            className="sidebar__brand"
            aria-label="AscendFi dashboard"
            title={collapsed ? 'AscendFi dashboard' : undefined}
          >
            <Logo />
          </Link>
          <button
            type="button"
            className="icon-btn sidebar__collapse"
            onClick={toggleCollapsed}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-controls="app-sidebar"
            aria-expanded={!collapsed}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? (
              <PanelLeftOpen size={18} aria-hidden="true" />
            ) : (
              <PanelLeftClose size={18} aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            className="icon-btn sidebar__close"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation"
          >
            <X size={19} aria-hidden="true" />
          </button>
        </div>

        <nav className="sidebar__nav">
          <p className="sidebar__label">Workspace</p>
          {primaryNav.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={navClass}
              aria-label={collapsed ? item.label : undefined}
            >
              <item.icon size={19} aria-hidden="true" />
              <span className="nav-link__label">{item.label}</span>
              <span className="nav-tooltip" aria-hidden="true">
                {item.label}
              </span>
            </NavLink>
          ))}

          {isAdmin && (
            <>
              <p className="sidebar__label sidebar__label--spaced">Administration</p>
              <NavLink
                to="/admin"
                className={navClass}
                aria-label={collapsed ? 'Admin' : undefined}
              >
                <ShieldCheck size={19} aria-hidden="true" />
                <span className="nav-link__label">Admin</span>
                <span className="nav-tooltip" aria-hidden="true">
                  Admin
                </span>
              </NavLink>
            </>
          )}
        </nav>

        <BotanicalSprig className="sidebar__sprig" />

        <div className="sidebar__footer">
          <div className="sidebar__profile">
            <Link
              to="/settings"
              className="profile-summary"
              title={collapsed ? 'Profile settings' : undefined}
            >
              <Avatar name={user?.name} size="md" />
              <span className="profile-summary__copy">
                <strong>{user?.name}</strong>
                <span>{user?.role === 'admin' ? 'Administrator' : 'Member'}</span>
              </span>
            </Link>
            <button
              type="button"
              className="icon-btn profile-logout"
              onClick={handleLogout}
              disabled={loggingOut}
              aria-label="Sign out"
              title="Sign out"
            >
              {loggingOut ? <InlineLoader label="Signing out" /> : <LogOut size={17} aria-hidden="true" />}
            </button>
          </div>
        </div>
      </aside>

      <main id="main-content" className="app-main" tabIndex={-1}>
        <div className="app-content">
          <Outlet />
        </div>
      </main>
    </div>
  );
};
