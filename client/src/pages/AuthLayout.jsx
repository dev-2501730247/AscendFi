import { ChartNoAxesCombined, Target, Wallet } from 'lucide-react';
import { Link } from 'react-router-dom';
import { BotanicalSprig } from '../components/BotanicalSprig';
import { Logo } from '../components/Logo';

const features = [
  {
    icon: Wallet,
    title: 'See your whole picture',
    text: 'Income, spending and balance in one calm view.',
  },
  {
    icon: Target,
    title: 'Build intentional budgets',
    text: 'Give every category a limit and watch it in real time.',
  },
  {
    icon: ChartNoAxesCombined,
    title: 'Notice the progress',
    text: 'Simple trends help small habits add up over time.',
  },
];

export const AuthLayout = ({ children }) => (
  <div className="auth-shell">
    <section className="auth-visual" aria-label="About AscendFi">
      <BotanicalSprig className="auth-visual__sprig" />
      <Link to="/" className="auth-visual__brand" aria-label="AscendFi home">
        <Logo />
      </Link>

      <div className="auth-visual__copy">
        <p className="eyebrow">Your financial space</p>
        <h1>A little progress every day goes a long way.</h1>
        <p>
          AscendFi is a calm, practical place to track spending, shape monthly
          budgets and understand where your money is going.
        </p>
      </div>

      <div className="auth-features">
        {features.map((feature) => (
          <div className="auth-feature" key={feature.title}>
            <span className="auth-feature__icon">
              <feature.icon size={18} aria-hidden="true" />
            </span>
            <div>
              <strong>{feature.title}</strong>
              <p>{feature.text}</p>
            </div>
          </div>
        ))}
      </div>

      <p className="auth-visual__footer">Track. Manage. Ascend.</p>
    </section>

    <section className="auth-panel">
      <div className="auth-panel__top">
        <Link to="/" className="auth-panel__brand" aria-label="AscendFi home">
          <Logo compact />
        </Link>
      </div>
      <div className="auth-card">{children}</div>
      <p className="auth-panel__note">Your session is protected by a secure HTTP-only cookie.</p>
    </section>
  </div>
);
