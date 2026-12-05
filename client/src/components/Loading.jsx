import { SproutMark } from './Logo';

export const LoadingScreen = ({ label = 'Preparing your financial space' }) => (
  <div className="loading-screen" role="status" aria-live="polite">
    <span className="loading-screen__mark">
      <SproutMark size={48} />
    </span>
    <span className="loading-screen__label">{label}</span>
    <span className="loading-screen__bar" aria-hidden="true">
      <span />
    </span>
  </div>
);

export const InlineLoader = ({ label = 'Loading' }) => (
  <span className="inline-loader" role="status" aria-label={label}>
    <span aria-hidden="true" />
    <span className="sr-only">{label}</span>
  </span>
);
