import { ArrowDownLeft, ArrowUpRight, Wallet } from 'lucide-react';
import { formatCurrency } from '../utils/format';

const toneIcons = {
  balance: Wallet,
  income: ArrowDownLeft,
  expense: ArrowUpRight,
  neutral: Wallet,
};

export const StatCard = ({
  label,
  value,
  displayValue,
  tone = 'neutral',
  detail,
  icon,
  className = '',
}) => {
  const Icon = icon || toneIcons[tone] || Wallet;

  return (
    <article className={`stat-card stat-card--${tone} ${className}`.trim()}>
      <div className="stat-card__top">
        <span className="stat-card__icon">
          <Icon size={20} aria-hidden="true" />
        </span>
        <span className="stat-card__label">{label}</span>
      </div>
      <div className="stat-card__value">
        {displayValue !== undefined ? displayValue : formatCurrency(value)}
      </div>
      {detail && <p className="stat-card__detail">{detail}</p>}
    </article>
  );
};
