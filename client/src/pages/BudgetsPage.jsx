import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pencil, Plus, Target, Trash2, TrendingDown, Wallet } from 'lucide-react';
import { budgetApi } from '../api/budgets';
import { getApiError } from '../api/client';
import { BudgetModal } from '../components/BudgetModal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EmptyState, ErrorState } from '../components/States';
import { MonthYearPicker } from '../components/MonthYearPicker';
import { PageHeader } from '../components/PageHeader';
import { ProgressBar } from '../components/ProgressBar';
import { useToast } from '../context/ToastContext';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { CategoryIcon } from '../utils/categories';
import {
  formatCurrency,
  formatMonth,
  getCurrentPeriod,
} from '../utils/format';

const BudgetSkeleton = () => (
  <div className="budget-grid" aria-hidden="true">
    {Array.from({ length: 4 }).map((_, index) => (
      <div className="skeleton skeleton--budget" key={index} />
    ))}
  </div>
);

export const BudgetsPage = () => {
  useDocumentTitle('Budgets');
  const { toast } = useToast();
  const [period, setPeriod] = useState(getCurrentPeriod);
  const [budgets, setBudgets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editor, setEditor] = useState({ open: false, budget: null });
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadBudgets = useCallback(
    async (showSkeleton = true) => {
      if (showSkeleton) setLoading(true);
      setError('');

      try {
        const result = await budgetApi.list({
          month: period.month,
          year: period.year,
          limit: 100,
        });
        setBudgets(result.data || []);
      } catch (loadError) {
        setError(getApiError(loadError, 'Could not load your budgets.'));
      } finally {
        setLoading(false);
      }
    },
    [period.month, period.year]
  );

  useEffect(() => {
    loadBudgets();
  }, [loadBudgets]);

  const totals = useMemo(
    () =>
      budgets.reduce(
        (accumulator, budget) => ({
          limit: accumulator.limit + budget.limit,
          spent: accumulator.spent + budget.actualSpending,
          remaining: accumulator.remaining + budget.remaining,
        }),
        { limit: 0, spent: 0, remaining: 0 }
      ),
    [budgets]
  );

  const handleSaved = (savedBudget) => {
    if (
      savedBudget &&
      (savedBudget.month !== period.month || savedBudget.year !== period.year)
    ) {
      setPeriod({ month: savedBudget.month, year: savedBudget.year });
      return;
    }

    loadBudgets(false);
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);

    try {
      await budgetApi.remove(deleteTarget._id);
      toast.success('Budget deleted.');
      setDeleteTarget(null);
      await loadBudgets(false);
    } catch (deleteError) {
      toast.error(getApiError(deleteError, 'Could not delete this budget.'));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="page budgets-page">
      <PageHeader
        title="Budgets"
        subtitle="Give each category a gentle boundary and keep your month intentional."
        actions={
          <>
            <MonthYearPicker
              month={period.month}
              year={period.year}
              onChange={setPeriod}
            />
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setEditor({ open: true, budget: null })}
            >
              <Plus size={17} aria-hidden="true" />
              Budget
            </button>
          </>
        }
      />

      <section className="budget-summary" aria-label="Budget totals">
        <div className="mini-stat">
          <span className="mini-stat__icon">
            <Target size={18} aria-hidden="true" />
          </span>
          <span>
            <small>Total budget</small>
            <strong>{formatCurrency(totals.limit)}</strong>
          </span>
        </div>
        <div className="mini-stat">
          <span className="mini-stat__icon mini-stat__icon--expense">
            <TrendingDown size={18} aria-hidden="true" />
          </span>
          <span>
            <small>Spent</small>
            <strong>{formatCurrency(totals.spent)}</strong>
          </span>
        </div>
        <div className="mini-stat">
          <span className="mini-stat__icon mini-stat__icon--income">
            <Wallet size={18} aria-hidden="true" />
          </span>
          <span>
            <small>Remaining</small>
            <strong>{formatCurrency(totals.remaining)}</strong>
          </span>
        </div>
        <p className="budget-summary__period">{formatMonth(period.year, period.month)}</p>
      </section>

      {error ? (
        <ErrorState message={error} onRetry={() => loadBudgets()} />
      ) : loading ? (
        <BudgetSkeleton />
      ) : budgets.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={Target}
            title="No budgets for this month"
            description="Create a category limit to see spending and remaining amounts at a glance."
            action={
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setEditor({ open: true, budget: null })}
              >
                <Plus size={15} aria-hidden="true" />
                Create budget
              </button>
            }
          />
        </div>
      ) : (
        <div className="budget-grid">
          {budgets.map((budget) => (
            <article
              className={`card budget-card${budget.isExceeded ? ' is-exceeded' : ''}`}
              key={budget._id}
            >
              <header className="budget-card__header">
                <span className="category-icon category-icon--lg">
                  <CategoryIcon category={budget.category} size={20} />
                </span>
                <div className="budget-card__title">
                  <h2>{budget.category}</h2>
                  <p>{formatMonth(budget.year, budget.month)}</p>
                </div>
                <div className="row-actions">
                  <button
                    type="button"
                    className="icon-btn icon-btn--sm"
                    onClick={() => setEditor({ open: true, budget })}
                    aria-label={`Edit ${budget.category} budget`}
                  >
                    <Pencil size={15} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="icon-btn icon-btn--sm icon-btn--danger"
                    onClick={() => setDeleteTarget(budget)}
                    aria-label={`Delete ${budget.category} budget`}
                  >
                    <Trash2 size={15} aria-hidden="true" />
                  </button>
                </div>
              </header>

              <div className="budget-card__amount">
                <strong>{formatCurrency(budget.actualSpending)}</strong>
                <span>of {formatCurrency(budget.limit)}</span>
              </div>

              <ProgressBar
                value={budget.percentageUtilization}
                tone={budget.isExceeded ? 'expense' : 'accent'}
              />

              <footer className="budget-card__footer">
                <span className={budget.isExceeded ? 'text-expense' : 'text-muted'}>
                  {budget.isExceeded
                    ? `${formatCurrency(Math.abs(budget.remaining))} over`
                    : `${formatCurrency(budget.remaining)} remaining`}
                </span>
                {budget.isExceeded && <span className="badge badge--warning">Over budget</span>}
              </footer>
            </article>
          ))}
        </div>
      )}

      <BudgetModal
        open={editor.open}
        budget={editor.budget}
        defaultMonth={period.month}
        defaultYear={period.year}
        onClose={() => setEditor({ open: false, budget: null })}
        onSaved={handleSaved}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete this budget?"
        description={
          deleteTarget
            ? `${deleteTarget.category} · ${formatCurrency(
                deleteTarget.limit
              )} for ${formatMonth(deleteTarget.year, deleteTarget.month)}.`
            : ''
        }
        loading={deleting}
        onConfirm={handleDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
};
