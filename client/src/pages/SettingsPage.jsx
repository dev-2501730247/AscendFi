import { useState } from 'react';
import { Check, LogOut, Palette, ShieldCheck, UserRound } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Avatar } from '../components/Avatar';
import { RoleBadge } from '../components/Badges';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { PageHeader } from '../components/PageHeader';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useTheme } from '../theme/ThemeContext';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { formatDate } from '../utils/format';

export const SettingsPage = () => {
  useDocumentTitle('Settings');
  const { user, logout } = useAuth();
  const { theme, setTheme, themes } = useTheme();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const handleLogout = async () => {
    setLoggingOut(true);
    await logout();
    toast.success('You have been signed out.');
    navigate('/login', { replace: true });
  };

  return (
    <div className="page settings-page">
      <PageHeader
        title="Settings"
        subtitle="Make AscendFi feel like your own. Your preferences stay on this device."
      />

      <div className="settings-grid">
        <section className="card settings-card">
          <header className="section-header">
            <div>
              <h2>Profile</h2>
              <p>Your AscendFi account information</p>
            </div>
            <UserRound size={19} aria-hidden="true" />
          </header>

          <div className="profile-panel">
            <Avatar name={user?.name} size="xl" />
            <div>
              <h3>{user?.name}</h3>
              <p>{user?.email}</p>
              <div className="profile-panel__badges">
                <RoleBadge role={user?.role || 'user'} />
                {user?.role === 'admin' && (
                  <span className="badge badge--neutral">
                    <ShieldCheck size={13} aria-hidden="true" />
                    Platform admin
                  </span>
                )}
              </div>
            </div>
          </div>

          <dl className="detail-list">
            <div>
              <dt>Member since</dt>
              <dd>{user?.createdAt ? formatDate(user.createdAt) : '—'}</dd>
            </div>
            <div>
              <dt>Session</dt>
              <dd>Protected by an HTTP-only cookie</dd>
            </div>
          </dl>
        </section>

        <section className="card settings-card">
          <header className="section-header">
            <div>
              <h2>Appearance</h2>
              <p>Choose a theme that feels right for your space</p>
            </div>
            <Palette size={19} aria-hidden="true" />
          </header>

          <div className="theme-grid" role="group" aria-label="Color theme">
            {themes.map((option) => {
              const selected = theme === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  className={`theme-option${selected ? ' is-selected' : ''}`}
                  onClick={() => setTheme(option.id)}
                  aria-pressed={selected}
                  aria-label={`Use ${option.name} theme`}
                >
                  <div className="theme-preview" data-theme={option.id} aria-hidden="true">
                    <span className="theme-preview__sidebar" />
                    <span className="theme-preview__main">
                      <span className="theme-preview__title" />
                      <span className="theme-preview__cards">
                        <i />
                        <i />
                        <i />
                      </span>
                      <span className="theme-preview__chart" />
                    </span>
                    <span className="theme-preview__leaf" />
                  </div>

                  <span className="theme-option__copy">
                    <strong>{option.name}</strong>
                    <small>{option.description}</small>
                    <span className="swatches" aria-hidden="true">
                      {option.swatches.map((color) => (
                        <i key={color} style={{ background: color }} />
                      ))}
                    </span>
                  </span>

                  {selected && (
                    <span className="theme-option__check">
                      <Check size={14} aria-hidden="true" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </section>

        <section className="card settings-card settings-card--account">
          <header className="section-header">
            <div>
              <h2>Account</h2>
              <p>Manage the session on this device</p>
            </div>
          </header>

          <p className="settings-note">
            Signing out clears your AscendFi session cookie. Your financial records stay intact.
          </p>

          <button
            type="button"
            className="btn btn-danger"
            onClick={() => setLogoutOpen(true)}
          >
            <LogOut size={16} aria-hidden="true" />
            Sign out
          </button>
        </section>
      </div>

      <ConfirmDialog
        open={logoutOpen}
        title="Sign out of AscendFi?"
        description="You can sign back in at any time with your email or GitHub account."
        confirmLabel="Sign out"
        confirmIcon={LogOut}
        loadingLabel="Signing out"
        loading={loggingOut}
        onConfirm={handleLogout}
        onClose={() => setLogoutOpen(false)}
      />
    </div>
  );
};
