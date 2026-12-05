import { clamp, formatPercent } from '../utils/format';

export const ProgressBar = ({
  value = 0,
  label,
  tone = 'accent',
  showValue = true,
  className = '',
}) => {
  const safeValue = Number.isFinite(Number(value)) ? Number(value) : 0;
  const width = clamp(safeValue, 0, 100);

  return (
    <div className={`progress ${className}`.trim()}>
      {(label || showValue) && (
        <div className="progress__meta">
          {label && <span>{label}</span>}
          {showValue && <span>{formatPercent(safeValue)}%</span>}
        </div>
      )}
      <div
        className={`progress__track progress__track--${tone}`}
        role="progressbar"
        aria-valuemin="0"
        aria-valuemax="100"
        aria-valuenow={Math.round(width)}
        aria-label={label || 'Progress'}
      >
        <span style={{ width: `${width}%` }} />
      </div>
    </div>
  );
};
