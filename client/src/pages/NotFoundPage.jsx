import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { Logo } from '../components/Logo';
import { useAuth } from '../context/AuthContext';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

export const NotFoundPage = () => {
  useDocumentTitle('Page not found');
  const { user } = useAuth();

  return (
    <div className="not-found">
      <Logo />
      <div className="not-found__card card">
        <span className="not-found__icon">
          <Compass size={26} aria-hidden="true" />
        </span>
        <p className="eyebrow">404</p>
        <h1>This path hasn’t sprouted yet.</h1>
        <p>The page you’re looking for does not exist or has moved.</p>
        <div className="not-found__actions">
          <Link to="/dashboard" className="btn btn-primary">
            Go to dashboard
          </Link>
          <Link to={user ? '/transactions' : '/login'} className="btn btn-secondary">
            {user ? 'View transactions' : 'Sign in'}
          </Link>
        </div>
      </div>
    </div>
  );
};
