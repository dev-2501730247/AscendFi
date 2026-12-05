import { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarRange, ChartNoAxesCombined, PieChart, RotateCcw } from 'lucide-react';
import { analyticsApi } from '../api/analytics';
import { getApiError } from '../api/client';
import { CashFlowChart, CATEGORY_COLORS, CategoryDonut } from '../components/Charts';
import { ChartLegend } from '../components/ChartLegend';
import { EmptyState, ErrorState } from '../components/States';
import { PageHeader } from '../components/PageHeader';
import { StatCard } from '../components/StatCard';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { CategoryIcon } from '../utils/categories';
import {
  formatCurrency,
  formatDate,
  formatMonthShort,
  formatPercent,
  savingsRate,
  todayInputValue,
} from '../utils/format';

const buildDefaultFilters = () => {
  const now = new Date();
  return {
    startDate: `${now.getFullYear()}-01-01`,
    endDate: todayInputValue(),
  };
};

const buildParams = (filters) => {
  const params = {};
  if (filters.startDate) params.startDate = filters.startDate;
  if (filters.endDate) params.endDate = filters.endDate;
  return params;
};

const getPreset = (preset) => {
  const now = new Date();
  const endDate = todayInputValue();

  if (preset === 'month') {
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    return {
      startDate: `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}-01`,
      endDate,
    };
  }

  if (preset === 'quarter') {
    const start = new Date(now.getFullYear(), now.getMonth() - 2, 1);
    return {
      startDate: `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}-01`,
      endDate,
    };
  }

  return { startDate: `${now.getFullYear()}-01-01`, endDate };
};

const AnalyticsSkeleton = () => (
  <div className="analytics-skeleton" aria-hidden="true">
    <div className="summary-grid">
      {[1, 2, 3, 4].map((item) => (
        <div className="skeleton skeleton--stat" key={item} />
      ))}
    </div>
    <div className="dashboard-grid">
      <div className="skeleton skeleton--panel" />
      <div className="skeleton skeleton--panel" />
    </div>
  </div>
);

export const AnalyticsPage = () => {
  useDocumentTitle('Analytics');
  const [form, setForm] = useState(buildDefaultFilters);
  const [filters, setFilters] = useState(buildDefaultFilters);
  const [summary, setSummary] = useState(null);
  const [trends, setTrends] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [formError, setFormError] = useState('');

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const params = buildParams(filters);
      const [summaryData, trendsData, categoryData] = await Promise.all([
        analyticsApi.summary(params),
        analyticsApi.trends(params),
        analyticsApi.categories(params),
      ]);

      setSummary(summaryData);
      setTrends(trendsData.trends || []);
      setCategories(categoryData.categories || []);
    } catch (loadError) {
      setError(getApiError(loadError, 'Could not load your analytics.'));
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const chartData = useMemo(
    () =>
      trends.map((item) => ({
        label: formatMonthShort(item.month),
        income: item.income,
        expenses: item.expenses,
      })),
    [trends]
  );

  const totalExpenses = summary?.totalExpenses || 0;
  const rate =
    summary && summary.totalIncome > 0
      ? savingsRate(summary.totalIncome, summary.totalExpenses)
      : null;

  const handleApply = (event) => {
    event.preventDefault();
    setFormError('');

    if (!form.startDate && !form.endDate) {
      setFormError('Choose a start or end date to define the analysis range.');
      return;
    }

    if (form.startDate && form.endDate && form.startDate > form.endDate) {
      setFormError('The start date must be on or before the end date.');
      return;
    }

    setFilters({ ...form });
  };

  const applyPreset = (preset) => {
    const next = getPreset(preset);
    setForm(next);
    setFilters(next);
    setFormError('');
  };

  const reset = () => {
    const next = buildDefaultFilters();
    setForm(next);
    setFilters(next);
    setFormError('');
  };

  const rangeLabel =
    filters.startDate || filters.endDate
      ? `${filters.startDate ? formatDate(filters.startDate) : 'Beginning'} – ${
          filters.endDate ? formatDate(filters.endDate) : 'Today'
        }`
      : 'All recorded transactions';

  return (
    <div className="page analytics-page">
      <PageHeader
        title="Analytics"
        subtitle="Step back, notice patterns and understand the shape of your spending."
        actions={
          <div className="preset-group" role="group" aria-label="Quick date ranges">
            <button type="button" className="chip" onClick={() => applyPreset('month')}>
              This month
            </button>
            <button type="button" className="chip" onClick={() => applyPreset('quarter')}>
              Last 3 months
            </button>
            <button type="button" className="chip" onClick={() => applyPreset('year')}>
              This year
            </button>
          </div>
        }
      />

      <form className="card filter-bar filter-bar--analytics" onSubmit={handleApply}>
        <div className="filter-bar__title">
          <CalendarRange size={17} aria-hidden="true" />
          <span>Date range</span>
        </div>

        <div className="field">
          <label htmlFor="analytics-start">From</label>
          <input
            id="analytics-start"
            type="date"
            value={form.startDate}
            onChange={(event) =>
              setForm((current) => ({ ...current, startDate: event.target.value }))
            }
          />
        </div>

        <div className="field">
          <label htmlFor="analytics-end">To</label>
          <input
            id="analytics-end"
            type="date"
            value={form.endDate}
            onChange={(event) =>
              setForm((current) => ({ ...current, endDate: event.target.value }))
            }
          />
        </div>

        <div className="filter-bar__actions">
          <button type="button" className="btn btn-ghost btn-sm" onClick={reset}>
            <RotateCcw size={15} aria-hidden="true" />
            Reset
          </button>
          <button type="submit" className="btn btn-secondary btn-sm">
            Apply
          </button>
        </div>

        {formError && (
          <p className="form-error form-error--block" role="alert">
            {formError}
          </p>
        )}
      </form>

      {error ? (
        <ErrorState message={error} onRetry={loadAnalytics} />
      ) : loading ? (
        <AnalyticsSkeleton />
      ) : (
        <>
          <div className="analytics-range">
            <span>Showing</span>
            <strong>{rangeLabel}</strong>
          </div>

          <section className="summary-grid summary-grid--four" aria-label="Financial summary">
            <StatCard
              label="Income"
              value={summary?.totalIncome || 0}
              tone="income"
              detail="Money in for this range"
            />
            <StatCard
              label="Expenses"
              value={summary?.totalExpenses || 0}
              tone="expense"
              detail="Money out for this range"
            />
            <StatCard
              label="Net balance"
              value={summary?.netBalance || 0}
              tone="balance"
              detail="Income minus expenses"
            />
            <article className="stat-card stat-card--neutral rate-card">
              <div className="stat-card__top">
                <span className="stat-card__icon">
                  <PieChart size={20} aria-hidden="true" />
                </span>
                <span className="stat-card__label">Savings rate</span>
              </div>
              <div className="stat-card__value">
                {rate === null ? '—' : `${formatPercent(rate)}%`}
              </div>
              <p className="stat-card__detail">
                {rate === null ? 'Add income to calculate this rate' : 'Share of income kept'}
              </p>
            </article>
          </section>

          <section className="dashboard-grid">
            <article className="card panel panel--chart">
              <header className="section-header">
                <div>
                  <h2>Income and expense trends</h2>
                  <p>Monthly movement across the selected range</p>
                </div>
                <ChartLegend
                  items={[
                    { label: 'Income', color: 'var(--income)' },
                    { label: 'Expenses', color: 'var(--expense)' },
                  ]}
                />
              </header>

              {chartData.some((item) => item.income > 0 || item.expenses > 0) ? (
                <CashFlowChart data={chartData} height={300} />
              ) : (
                <EmptyState
                  icon={ChartNoAxesCombined}
                  title="No trends in this range"
                  description="Try a wider date range or add a transaction."
                />
              )}
            </article>

            <article className="card panel panel--categories">
              <header className="section-header">
                <div>
                  <h2>Where expenses go</h2>
                  <p>Category share of total spending</p>
                </div>
              </header>

              {categories.length > 0 ? (
                <>
                  <CategoryDonut
                    data={categories}
                    total={totalExpenses}
                    height={250}
                  />
                  <div className="category-legend">
                    {categories.map((category, index) => (
                      <div className="category-legend__row" key={category.category}>
                        <span
                          className="category-legend__dot"
                          style={{
                            background: CATEGORY_COLORS[index % CATEGORY_COLORS.length],
                          }}
                          aria-hidden="true"
                        />
                        <CategoryIcon category={category.category} size={15} />
                        <span className="category-legend__name">{category.category}</span>
                        <span className="category-legend__amount">
                          {formatCurrency(category.total)}
                        </span>
                        <span className="category-legend__percent">
                          {formatPercent(category.percentage)}%
                        </span>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <EmptyState
                  icon={PieChart}
                  title="No expenses to break down"
                  description="Expense categories will appear here once you record spending."
                />
              )}
            </article>
          </section>
        </>
      )}
    </div>
  );
};
