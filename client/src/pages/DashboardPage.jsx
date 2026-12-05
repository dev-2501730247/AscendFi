import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ChartNoAxesCombined,
  Plus,
  Target,
  Wallet,
} from 'lucide-react';
import { analyticsApi } from '../api/analytics';
import { getApiError } from '../api/client';
import { CashFlowChart } from '../components/Charts';
import { ChartLegend } from '../components/ChartLegend';
import { CategoryBadge, TypeBadge } from '../components/Badges';
import { EmptyState, ErrorState } from '../components/States';
import { PageHeader } from '../components/PageHeader';
import { ProgressBar } from '../components/ProgressBar';
import { StatCard } from '../components/StatCard';
import { TransactionModal } from '../components/TransactionModal';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { CategoryIcon } from '../utils/categories';
import {
  DASHBOARD_PERIODS,
  getDashboardPeriodQuery,
} from '../utils/constants';
import {
  formatCurrency,
  formatDate,
  formatMonth,
  formatMonthShort,
  formatSignedCurrency,
  getCurrentPeriod,
} from '../utils/format';

const periodLabel = (period) =>
  DASHBOARD_PERIODS.find((item) => item.value === period)?.label || 'This month';

const DashboardSkeleton = () => (
  <div className="dashboard-skeleton" aria-hidden="true">
    <div className="summary-grid">
      {[1, 2, 3].map((item) => (
        <div className="skeleton skeleton--stat" key={item} />
      ))}
    </div>
    <div className="dashboard-grid">
      <div className="skeleton skeleton--panel" />
      <div className="skeleton skeleton--panel" />
    </div>
    <div className="skeleton skeleton--table" />
  </div>
);

export const DashboardPage = () => {
  useDocumentTitle('Dashboard');
  const [period, setPeriod] = useState('month');
  const [summary, setSummary] = useState(null);
  const [trends, setTrends] = useState([]);
  const [budgetData, setBudgetData] = useState(null);
  const [recent, setRecent] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [transactionOpen, setTransactionOpen] = useState(false);

  const current = useMemo(() => getCurrentPeriod(), []);
  const periodQuery = useMemo(() => getDashboardPeriodQuery(period), [period]);
  const trendYear = periodQuery.year || current.year;

  const loadData = useCallback(
    async (showSkeleton = true) => {
      if (showSkeleton) setLoading(true);
      setError('');

      try {
        const [summaryData, trendsData, budgetsData, recentData] = await Promise.all([
          analyticsApi.summary(periodQuery),
          analyticsApi.trends({ year: trendYear }),
          analyticsApi.budgets({
            month: current.month,
            year: current.year,
          }),
          analyticsApi.recent({ limit: 5 }),
        ]);

        setSummary(summaryData);
        setTrends(trendsData.trends || []);
        setBudgetData(budgetsData);
        setRecent(recentData || []);
      } catch (loadError) {
        setError(getApiError(loadError, 'Could not load your dashboard.'));
      } finally {
        setLoading(false);
      }
    },
    [current.month, current.year, periodQuery, trendYear]
  );

  useEffect(() => {
    loadData();
  }, [loadData]);

  const chartData = useMemo(
    () =>
      trends.map((item) => ({
        label: formatMonthShort(item.month),
        income: item.income,
        expenses: item.expenses,
      })),
    [trends]
  );

  const budgets = budgetData?.budgets || [];
  const visibleBudgets = budgets.slice(0, 4);

  if (loading) return <DashboardSkeleton />;

  return (
    <div className="page dashboard-page">
      <PageHeader
        title="Your financial space."
        subtitle="A little progress every day goes a long way."
        actions={
          <>
            <label className="period-select">
              <span className="sr-only">Overview period</span>
              <select value={period} onChange={(event) => setPeriod(event.target.value)}>
                {DASHBOARD_PERIODS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
            <button type="button" className="btn btn-primary" onClick={() => setTransactionOpen(true)}>
              <Plus size={17} aria-hidden="true" />
              Transaction
            </button>
          </>
        }
      />

      {error ? (
        <ErrorState message={error} onRetry={() => loadData()} />
      ) : (
        <>
          <section className="summary-grid" aria-label="Financial summary">
            <StatCard
              label="Total balance"
              value={summary?.netBalance || 0}
              tone="balance"
              detail={`${periodLabel(period)} · income minus expenses`}
              className="stat-card--wide"
            />
            <StatCard
              label="Income"
              value={summary?.totalIncome || 0}
              tone="income"
              detail={`${summary?.transactionCount || 0} entries in view`}
            />
            <StatCard
              label="Expenses"
              value={summary?.totalExpenses || 0}
              tone="expense"
              detail={`${periodLabel(period)} · money out`}
            />
          </section>

          <section className="dashboard-grid">
            <article className="card panel panel--chart">
              <header className="section-header">
                <div>
                  <h2>Cash flow</h2>
                  <p>{trendYear} monthly movement</p>
                </div>
                <ChartLegend
                  items={[
                    { label: 'Income', color: 'var(--income)' },
                    { label: 'Expenses', color: 'var(--expense)' },
                  ]}
                />
              </header>

              {chartData.some((item) => item.income > 0 || item.expenses > 0) ? (
                <CashFlowChart data={chartData} height={282} />
              ) : (
                <EmptyState
                  icon={ChartNoAxesCombined}
                  title="No cash flow yet"
                  description="Add your first transaction to start seeing your monthly rhythm."
                  action={
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => setTransactionOpen(true)}
                    >
                      <Plus size={15} aria-hidden="true" />
                      Add transaction
                    </button>
                  }
                />
              )}
            </article>

            <article className="card panel panel--budgets">
              <header className="section-header">
                <div>
                  <h2>Monthly budgets</h2>
                  <p>{formatMonth(current.year, current.month)}</p>
                </div>
                <Link to="/budgets" className="text-link">
                  View all <ArrowRight size={14} aria-hidden="true" />
                </Link>
              </header>

              {visibleBudgets.length > 0 ? (
                <div className="budget-list">
                  {visibleBudgets.map((budget) => (
                    <div className="budget-list__item" key={budget._id}>
                      <span className="category-icon">
                        <CategoryIcon category={budget.category} size={17} />
                      </span>
                      <div className="budget-list__body">
                        <div className="budget-list__top">
                          <span>{budget.category}</span>
                          <strong>{formatCurrency(budget.limit)}</strong>
                        </div>
                        <ProgressBar
                          value={budget.percentageUtilization}
                          showValue={false}
                          tone={budget.isExceeded ? 'expense' : 'accent'}
                        />
                        <div className="budget-list__meta">
                          <span>{formatCurrency(budget.actualSpending)} spent</span>
                          <span>{Math.round(budget.percentageUtilization)}%</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState
                  icon={Target}
                  title="No budgets for this month"
                  description="Create category limits to make spending more intentional."
                  action={
                    <Link to="/budgets" className="btn btn-secondary btn-sm">
                      Create a budget
                    </Link>
                  }
                />
              )}
            </article>
          </section>

          <section className="card panel panel--table">
            <header className="section-header">
              <div>
                <h2>Recent transactions</h2>
                <p>Your latest five entries</p>
              </div>
              <Link to="/transactions" className="text-link">
                View all <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </header>

            {recent.length > 0 ? (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th scope="col">Date</th>
                      <th scope="col">Description</th>
                      <th scope="col">Category</th>
                      <th scope="col">Type</th>
                      <th scope="col" className="align-right">
                        Amount
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {recent.map((transaction) => (
                      <tr key={transaction._id}>
                        <td className="nowrap">{formatDate(transaction.date)}</td>
                        <td>
                          <span className="table-primary">
                            {transaction.description || 'Untitled transaction'}
                          </span>
                        </td>
                        <td>
                          <CategoryBadge category={transaction.category} />
                        </td>
                        <td>
                          <TypeBadge type={transaction.type} />
                        </td>
                        <td
                          className={`align-right nowrap amount amount--${transaction.type}`}
                        >
                          {formatSignedCurrency(transaction.amount, transaction.type)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState
                icon={Wallet}
                title="Your transaction history is empty"
                description="Add income or an expense and it will appear here."
                action={
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setTransactionOpen(true)}
                  >
                    <Plus size={15} aria-hidden="true" />
                    Add transaction
                  </button>
                }
              />
            )}
          </section>
        </>
      )}

      <TransactionModal
        open={transactionOpen}
        onClose={() => setTransactionOpen(false)}
        onSaved={() => loadData(false)}
      />
    </div>
  );
};
