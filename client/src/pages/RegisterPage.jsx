import { useState } from 'react';
import { Eye, EyeOff, Lock, Mail, UserRound } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { getApiError } from '../api/client';
import { GithubButton } from '../components/GithubButton';
import { InlineLoader } from '../components/Loading';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { AuthLayout } from './AuthLayout';

const isWithinPasswordByteLimit = (value) =>
  new TextEncoder().encode(value).length <= 72;

export const RegisterPage = () => {
  useDocumentTitle('Create account');
  const { register } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const update = (field) => (event) => {
    setForm((current) => ({ ...current, [field]: event.target.value }));
    setErrors((current) => ({ ...current, [field]: '' }));
    setServerError('');
  };

  const validate = () => {
    const nextErrors = {};

    if (!form.name.trim()) nextErrors.name = 'Enter your name.';
    else if (form.name.trim().length > 100) nextErrors.name = 'Name must be 100 characters or fewer.';

    if (!form.email.trim()) nextErrors.email = 'Enter your email address.';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      nextErrors.email = 'Enter a valid email address.';
    }

    if (form.password.length < 8) nextErrors.password = 'Use at least 8 characters.';
    else if (!isWithinPasswordByteLimit(form.password)) {
      nextErrors.password = 'Password must be 72 UTF-8 bytes or fewer.';
    }

    if (form.confirmPassword !== form.password) {
      nextErrors.confirmPassword = 'Passwords do not match.';
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!validate()) return;

    setSubmitting(true);

    try {
      const profile = await register({
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
      });
      toast.success(`Your space is ready, ${profile.name.split(' ')[0]}.`);
      navigate('/dashboard', { replace: true });
    } catch (error) {
      const message = getApiError(error, 'Could not create your account.');
      setServerError(message);
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout>
      <div className="auth-card__heading">
        <p className="eyebrow">Start small</p>
        <h2>Create your account</h2>
        <p>Track your money with clarity and build a calmer financial rhythm.</p>
      </div>

      {serverError && (
        <p className="form-error form-error--block" role="alert">
          {serverError}
        </p>
      )}

      <form className="form" onSubmit={handleSubmit} noValidate>
        <div className="field">
          <label htmlFor="register-name">Full name</label>
          <div className="input-with-icon">
            <UserRound size={17} aria-hidden="true" />
            <input
              id="register-name"
              type="text"
              autoComplete="name"
              placeholder="Your name"
              value={form.name}
              onChange={update('name')}
              aria-invalid={Boolean(errors.name)}
              aria-describedby={errors.name ? 'register-name-error' : undefined}
            />
          </div>
          {errors.name && (
            <p className="form-error" id="register-name-error">
              {errors.name}
            </p>
          )}
        </div>

        <div className="field">
          <label htmlFor="register-email">Email</label>
          <div className="input-with-icon">
            <Mail size={17} aria-hidden="true" />
            <input
              id="register-email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={form.email}
              onChange={update('email')}
              aria-invalid={Boolean(errors.email)}
              aria-describedby={errors.email ? 'register-email-error' : undefined}
            />
          </div>
          {errors.email && (
            <p className="form-error" id="register-email-error">
              {errors.email}
            </p>
          )}
        </div>

        <div className="field">
          <label htmlFor="register-password">Password</label>
          <div className="input-with-icon input-with-icon--action">
            <Lock size={17} aria-hidden="true" />
            <input
              id="register-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="At least 8 characters"
              value={form.password}
              onChange={update('password')}
              aria-invalid={Boolean(errors.password)}
              aria-describedby={
                errors.password ? 'register-password-error register-password-hint' : 'register-password-hint'
              }
            />
            <button
              type="button"
              className="input-action"
              onClick={() => setShowPassword((current) => !current)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
            </button>
          </div>
          <p className="field__hint" id="register-password-hint">
            8+ characters. Up to 72 UTF-8 bytes.
          </p>
          {errors.password && (
            <p className="form-error" id="register-password-error">
              {errors.password}
            </p>
          )}
        </div>

        <div className="field">
          <label htmlFor="register-confirm">Confirm password</label>
          <div className="input-with-icon">
            <Lock size={17} aria-hidden="true" />
            <input
              id="register-confirm"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="Repeat your password"
              value={form.confirmPassword}
              onChange={update('confirmPassword')}
              aria-invalid={Boolean(errors.confirmPassword)}
              aria-describedby={errors.confirmPassword ? 'register-confirm-error' : undefined}
            />
          </div>
          {errors.confirmPassword && (
            <p className="form-error" id="register-confirm-error">
              {errors.confirmPassword}
            </p>
          )}
        </div>

        <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
          {submitting && <InlineLoader label="Creating account" />}
          {submitting ? 'Creating account…' : 'Create account'}
        </button>
      </form>

      <div className="auth-divider">
        <span>or</span>
      </div>

      <GithubButton />

      <p className="auth-switch">
        Already have an account? <Link to="/login">Sign in</Link>
      </p>
    </AuthLayout>
  );
};
