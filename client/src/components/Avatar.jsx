import { getInitials } from '../utils/format';

export const Avatar = ({ name, size = 'md', className = '' }) => (
  <span
    className={`avatar avatar--${size} ${className}`.trim()}
    aria-hidden="true"
    title={name || undefined}
  >
    {getInitials(name || 'AscendFi')}
  </span>
);
