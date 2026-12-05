import { CategoryIcon } from '../utils/categories';

export const CategoryBadge = ({ category }) => (
  <span className="badge badge--category">
    <CategoryIcon category={category} size={14} />
    <span>{category || 'Uncategorised'}</span>
  </span>
);

export const TypeBadge = ({ type }) => (
  <span className={`badge badge--${type}`}>
    <span className="badge__dot" aria-hidden="true" />
    {type === 'income' ? 'Income' : 'Expense'}
  </span>
);

export const RoleBadge = ({ role }) => (
  <span className={`badge badge--role badge--role-${role}`}>
    {role === 'admin' ? 'Admin' : 'User'}
  </span>
);
