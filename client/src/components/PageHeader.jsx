export const PageHeader = ({ eyebrow, title, subtitle, actions, className = '' }) => (
  <header className={`page-header ${className}`.trim()}>
    <div className="page-header__copy">
      {eyebrow && <p className="eyebrow">{eyebrow}</p>}
      <h1>{title}</h1>
      {subtitle && <p className="page-header__subtitle">{subtitle}</p>}
    </div>
    {actions && <div className="page-header__actions">{actions}</div>}
  </header>
);
