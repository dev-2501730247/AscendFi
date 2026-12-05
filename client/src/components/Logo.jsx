export const SproutMark = ({ size = 34 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 48 48"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
    focusable="false"
  >
    <path
      d="M24 41V20.5"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
    />
    <path
      d="M24 28.5C17.2 28.5 11.8 23.6 11.8 17.1C18.2 17.1 24 21.6 24 28.5Z"
      fill="var(--logo-leaf)"
      stroke="currentColor"
      strokeWidth="1.95"
      strokeLinejoin="round"
    />
    <path
      d="M24 22.5C24 15.9 29.1 11 36.2 11C36.2 17.3 31.1 22.5 24 22.5Z"
      fill="var(--logo-leaf-alt)"
      stroke="currentColor"
      strokeWidth="1.95"
      strokeLinejoin="round"
    />
  </svg>
);

export const Logo = ({ compact = false, className = '' }) => (
  <span className={`brand ${compact ? 'brand--compact' : ''} ${className}`.trim()}>
    <span className="brand__mark">
      <SproutMark size={compact ? 28 : 36} />
    </span>
    <span className="brand__text">
      <span className="brand__name">AscendFi</span>
      {!compact && <span className="brand__tagline">Track. Manage. Ascend.</span>}
    </span>
  </span>
);
