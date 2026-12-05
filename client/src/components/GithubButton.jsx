import { useState } from 'react';
import { Github } from 'lucide-react';
import { checkGithubOAuth } from '../api/auth';
import { InlineLoader } from './Loading';

export const GithubButton = () => {
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState('');

  const handleClick = async () => {
    setChecking(true);
    setError('');
    const result = await checkGithubOAuth();

    if (!result.available) {
      setError(result.message);
      setChecking(false);
      return;
    }

    window.location.assign('/api/auth/github');
  };

  return (
    <div className="oauth">
      <button
        type="button"
        className="btn btn-secondary btn-block"
        onClick={handleClick}
        disabled={checking}
      >
        {checking ? <InlineLoader label="Checking GitHub sign-in" /> : <Github size={18} aria-hidden="true" />}
        {checking ? 'Checking GitHub…' : 'Continue with GitHub'}
      </button>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
};
