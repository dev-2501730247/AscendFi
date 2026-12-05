import { RotateCcw } from 'lucide-react';

export const EmptyState = ({ icon: Icon, title, description, action, className = '' }) => (
  <div className={`empty-state ${className}`.trim()}>
    {Icon && (
      <span className="empty-state__icon">
        <Icon size={24} aria-hidden="true" />
      </span>
    )}
    <h3>{title}</h3>
    {description && <p>{description}</p>}
    {action && <div className="empty-state__action">{action}</div>}
  </div>
);

export const ErrorState = ({ message, onRetry, className = '' }) => (
  <div className={`error-state ${className}`.trim()} role="alert">
    <p>{message || 'Something went wrong while loading this view.'}</p>
    {onRetry && (
      <button type="button" className="btn btn-secondary btn-sm" onClick={onRetry}>
        <RotateCcw size={15} aria-hidden="true" />
        Try again
      </button>
    )}
  </div>
);
