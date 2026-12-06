import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Pencil,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Trash2,
  Wallet,
} from 'lucide-react';
import { getApiError } from '../api/client';
import { transactionApi } from '../api/transactions';
import { CategoryBadge, TypeBadge } from '../components/Badges';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { InlineLoader } from '../components/Loading';
import { EmptyState, ErrorState } from '../components/States';
import { PageHeader } from '../components/PageHeader';
import { TransactionModal } from '../components/TransactionModal';
import { useToast } from '../context/ToastContext';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { CATEGORY_SUGGESTIONS, PAGE_SIZE_OPTIONS } from '../utils/constants';
import {
  formatCurrency,
  formatDate,
  formatSignedCurrency,
} from '../utils/format';

const DEFAULT_QUERY = {
  type: '',
  category: '',
  startDate: '',
  endDate: '',
  sortBy: 'date',
  sortOrder: 'desc',
  page: 1,
  limit: 10,
};

const buildFilterParams = (query) => {
  const params = {
    sortBy: query.sortBy,
    sortOrder: query.sortOrder,
  };

  if (query.type) params.type = query.type;
  if (query.category.trim()) params.category = query.category.trim();
  if (query.startDate) params.startDate = query.startDate;
  if (query.endDate) params.endDate = query.endDate;

  return params;
};

const buildParams = (query) => ({
  ...buildFilterParams(query),
  page: query.page,
  limit: query.limit,
});

const getSortIcon = (query, field) => {
  if (query.sortBy !== field) return ArrowUpDown;
  return query.sortOrder === 'asc' ? ArrowUp : ArrowDown;
};

const TransactionTableSkeleton = () => (
  <div className="table-skeleton" aria-hidden="true">
    {Array.from({ length: 6 }).map((_, index) => (
      <div className="skeleton skeleton--row" key={index} />
    ))}
  </div>
);

export const TransactionsPage = () => {
  useDocumentTitle('Transactions');
  const { toast } = useToast();
  const [form, setForm] = useState({
    type: '',
    category: '',
    startDate: '',
    endDate: '',
    limit: 10,
  });
  const [query, setQuery] = useState(DEFAULT_QUERY);
  const [transactions, setTransactions] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0, limit: 10 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [formError, setFormError] = useState('');
  const [editor, setEditor] = useState({ open: false, transaction: null });
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [exporting, setExporting] = useState(false);

  const loadTransactions = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const result = await transactionApi.list(buildParams(query));
      setTransactions(result.data || []);
      setPagination(result.pagination);
    } catch (loadError) {
      setError(getApiError(loadError, 'Could not load your transactions.'));
    } finally {
      setLoading(false);
    }
  }, [query]);

  useEffect(() => {
    loadTransactions();
  }, [loadTransactions]);

  const activeFilters = useMemo(
    () =>
      Boolean(form.type || form.category || form.startDate || form.endDate) ||
      query.type ||
      query.category ||
      query.startDate ||
      query.endDate,
    [form, query]
  );

  const handleFilterSubmit = (event) => {
    event.preventDefault();
    setFormError('');

    if (form.startDate && form.endDate && form.startDate > form.endDate) {
      setFormError('The start date must be on or before the end date.');
      return;
    }

    setQuery((current) => ({
      ...current,
      type: form.type,
      category: form.category,
      startDate: form.startDate,
      endDate: form.endDate,
      limit: Number(form.limit),
      page: 1,
    }));
  };

  const resetFilters = () => {
    setForm({ type: '', category: '', startDate: '', endDate: '', limit: query.limit });
    setFormError('');
    setQuery((current) => ({
      ...DEFAULT_QUERY,
      limit: current.limit,
    }));
  };

  const toggleSort = (field) => {
    setQuery((current) => ({
      ...current,
      sortBy: field,
      sortOrder:
        current.sortBy === field && current.sortOrder === 'asc' ? 'desc' : 'asc',
      page: 1,
    }));
  };

  const changePage = (nextPage) => {
    setQuery((current) => ({ ...current, page: nextPage }));
  };

  const handleExport = async () => {
    setExporting(true);

    try {
      const response = await transactionApi.exportCsv(buildFilterParams(query));
      const disposition = response.headers?.['content-disposition'] || '';
      const filenameMatch = disposition.match(/filename="?([^";]+)"?/i);
      const filename =
        filenameMatch?.[1] || `ascendfi-transactions-${new Date().toISOString().slice(0, 10)}.csv`;
      const url = window.URL.createObjectURL(
        new Blob([response.data], { type: 'text/csv;charset=utf-8' })
      );
      const link = document.createElement('a');

      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => window.URL.revokeObjectURL(url), 0);
      toast.success('CSV export downloaded.');
    } catch (exportError) {
      toast.error(getApiError(exportError, 'Could not export your transactions.'));
    } finally {
      setExporting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);

    try {
      await transactionApi.remove(deleteTarget._id);
      toast.success('Transaction deleted.');
      setDeleteTarget(null);

      if (transactions.length === 1 && query.page > 1) {
        setQuery((current) => ({ ...current, page: current.page - 1 }));
      } else {
        await loadTransactions();
      }
    } catch (deleteError) {
      toast.error(getApiError(deleteError, 'Could not delete this transaction.'));
    } finally {
      setDeleting(false);
    }
  };

  const sortLabel = (field, label) => {
    const SortIcon = getSortIcon(query, field);
    const active = query.sortBy === field;
    return (
      <button
        type="button"
        className={`sort-button${active ? ' is-active' : ''}`}
        onClick={() => toggleSort(field)}
        aria-label={`Sort by ${label}`}
      >
        {label}
        <SortIcon size={13} aria-hidden="true" />
      </button>
    );
  };

  const startIndex = pagination.total === 0 ? 0 : (pagination.page - 1) * pagination.limit + 1;
  const endIndex = Math.min(pagination.page * pagination.limit, pagination.total);

  return (
    <div className="page transactions-page">
      <PageHeader
        title="Transactions"
        subtitle="Every entry, in one place. Filter, sort and keep your records tidy."
        actions={
          <>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={handleExport}
              disabled={exporting}
            >
              {exporting ? (
                <InlineLoader label="Exporting transactions" />
              ) : (
                <Download size={17} aria-hidden="true" />
              )}
              {exporting ? 'Exporting...' : 'Export CSV'}
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setEditor({ open: true, transaction: null })}
            >
              <Plus size={17} aria-hidden="true" />
              Add transaction
            </button>
          </>
        }
      />

      <form className="card filter-bar" onSubmit={handleFilterSubmit}>
        <div className="filter-bar__title">
          <SlidersHorizontal size={17} aria-hidden="true" />
          <span>Filters</span>
        </div>

        <div className="field">
          <label htmlFor="filter-type">Type</label>
          <select
            id="filter-type"
            value={form.type}
            onChange={(event) => setForm((current) => ({ ...current, type: event.target.value }))}
          >
            <option value="">All types</option>
            <option value="income">Income</option>
            <option value="expense">Expense</option>
          </select>
        </div>

        <div className="field">
          <label htmlFor="filter-category">Category</label>
          <input
            id="filter-category"
            type="text"
            list="filter-category-options"
            placeholder="All categories"
            value={form.category}
            maxLength={50}
            onChange={(event) =>
              setForm((current) => ({ ...current, category: event.target.value }))
            }
          />
          <datalist id="filter-category-options">
            {CATEGORY_SUGGESTIONS.map((category) => (
              <option key={category} value={category} />
            ))}
          </datalist>
        </div>

        <div className="field">
          <label htmlFor="filter-start">From</label>
          <input
            id="filter-start"
            type="date"
            value={form.startDate}
            onChange={(event) =>
              setForm((current) => ({ ...current, startDate: event.target.value }))
            }
          />
        </div>

        <div className="field">
          <label htmlFor="filter-end">To</label>
          <input
            id="filter-end"
            type="date"
            value={form.endDate}
            onChange={(event) =>
              setForm((current) => ({ ...current, endDate: event.target.value }))
            }
          />
        </div>

        <div className="field field--compact">
          <label htmlFor="filter-limit">Rows</label>
          <select
            id="filter-limit"
            value={form.limit}
            onChange={(event) =>
              setForm((current) => ({ ...current, limit: Number(event.target.value) }))
            }
          >
            {PAGE_SIZE_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </div>

        <div className="filter-bar__actions">
          <button type="button" className="btn btn-ghost btn-sm" onClick={resetFilters}>
            <RotateCcw size={15} aria-hidden="true" />
            Reset
          </button>
          <button type="submit" className="btn btn-secondary btn-sm">
            Apply filters
          </button>
        </div>

        {formError && (
          <p className="form-error form-error--block" role="alert">
            {formError}
          </p>
        )}
      </form>

      <section className="card panel panel--table transactions-panel">
        <header className="section-header">
          <div>
            <h2>Transaction history</h2>
            <p>
              {pagination.total} {pagination.total === 1 ? 'record' : 'records'} found
            </p>
          </div>
        </header>

        {error ? (
          <ErrorState message={error} onRetry={loadTransactions} />
        ) : loading ? (
          <TransactionTableSkeleton />
        ) : transactions.length === 0 ? (
          <EmptyState
            icon={Wallet}
            title={activeFilters ? 'No matching transactions' : 'No transactions yet'}
            description={
              activeFilters
                ? 'Try widening your date range or clearing a filter.'
                : 'Add your first income or expense to start building your financial picture.'
            }
            action={
              activeFilters ? (
                <button type="button" className="btn btn-secondary btn-sm" onClick={resetFilters}>
                  Clear filters
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setEditor({ open: true, transaction: null })}
                >
                  <Plus size={15} aria-hidden="true" />
                  Add transaction
                </button>
              )
            }
          />
        ) : (
          <>
            <div className="table-wrap">
              <table className="data-table">
                <caption className="sr-only">Your transactions</caption>
                <thead>
                  <tr>
                    <th scope="col" aria-sort={query.sortBy === 'date' ? (query.sortOrder === 'asc' ? 'ascending' : 'descending') : 'none'}>
                      {sortLabel('date', 'Date')}
                    </th>
                    <th scope="col">Description</th>
                    <th scope="col" aria-sort={query.sortBy === 'category' ? (query.sortOrder === 'asc' ? 'ascending' : 'descending') : 'none'}>
                      {sortLabel('category', 'Category')}
                    </th>
                    <th scope="col">Type</th>
                    <th scope="col" className="align-right" aria-sort={query.sortBy === 'amount' ? (query.sortOrder === 'asc' ? 'ascending' : 'descending') : 'none'}>
                      {sortLabel('amount', 'Amount')}
                    </th>
                    <th scope="col">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {transactions.map((transaction) => (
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
                      <td className={`align-right nowrap amount amount--${transaction.type}`}>
                        {formatSignedCurrency(transaction.amount, transaction.type)}
                      </td>
                      <td>
                        <div className="row-actions">
                          <button
                            type="button"
                            className="icon-btn icon-btn--sm"
                            onClick={() => setEditor({ open: true, transaction })}
                            aria-label={`Edit ${transaction.description || transaction.category}`}
                          >
                            <Pencil size={15} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            className="icon-btn icon-btn--sm icon-btn--danger"
                            onClick={() => setDeleteTarget(transaction)}
                            aria-label={`Delete ${transaction.description || transaction.category}`}
                          >
                            <Trash2 size={15} aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <footer className="table-footer">
              <p>
                Showing {startIndex}–{endIndex} of {pagination.total}
              </p>
              <div className="pagination">
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => changePage(pagination.page - 1)}
                  disabled={pagination.page <= 1}
                  aria-label="Previous page"
                >
                  <ChevronLeft size={17} aria-hidden="true" />
                </button>
                <span>
                  Page {pagination.page} of {Math.max(pagination.pages, 1)}
                </span>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => changePage(pagination.page + 1)}
                  disabled={pagination.page >= pagination.pages}
                  aria-label="Next page"
                >
                  <ChevronRight size={17} aria-hidden="true" />
                </button>
              </div>
            </footer>
          </>
        )}
      </section>

      <TransactionModal
        open={editor.open}
        transaction={editor.transaction}
        onClose={() => setEditor({ open: false, transaction: null })}
        onSaved={loadTransactions}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete this transaction?"
        description={
          deleteTarget
            ? `${deleteTarget.description || deleteTarget.category} · ${formatCurrency(
                deleteTarget.amount
              )}. This action cannot be undone.`
            : ''
        }
        loading={deleting}
        onConfirm={handleDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
};
