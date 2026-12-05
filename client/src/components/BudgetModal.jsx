import { useEffect, useState } from 'react';
import { Plus, Save } from 'lucide-react';
import { budgetApi } from '../api/budgets';
import { getApiError } from '../api/client';
import { useToast } from '../context/ToastContext';
import { InlineLoader } from './Loading';
import { Modal } from './Modal';
import { CATEGORY_SUGGESTIONS, MONTH_OPTIONS, getYearOptions } from '../utils/constants';
import { paiseToRupeeInput, rupeesToPaise } from '../utils/format';

export const BudgetModal = ({
  open,
  onClose,
  budget,
  defaultMonth,
  defaultYear,
  onSaved,
}) => {
  const { toast } = useToast();
  const [form, setForm] = useState({
    category: '',
    limit: '',
    month: defaultMonth,
    year: defaultYear,
  });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;

    if (budget) {
      setForm({
        category: budget.category || '',
        limit: paiseToRupeeInput(budget.limit),
        month: budget.month,
        year: budget.year,
      });
    } else {
      setForm({
        category: '',
        limit: '',
        month: defaultMonth,
        year: defaultYear,
      });
    }

    setErrors({});
    setServerError('');
    setSubmitting(false);
  }, [open, budget, defaultMonth, defaultYear]);

  const update = (field) => (event) => {
    setForm((current) => ({ ...current, [field]: event.target.value }));
    setErrors((current) => ({ ...current, [field]: '' }));
    setServerError('');
  };

  const validate = () => {
    const nextErrors = {};
    const limitResult = rupeesToPaise(form.limit);
    const category = form.category.trim();
    const month = Number(form.month);
    const year = Number(form.year);

    if (!category) nextErrors.category = 'Choose or enter a category.';
    else if (category.length > 50) nextErrors.category = 'Category must be 50 characters or fewer.';

    if (limitResult.error) nextErrors.limit = limitResult.error;
    if (!Number.isInteger(month) || month < 1 || month > 12) nextErrors.month = 'Choose a month.';
    if (!Number.isInteger(year) || year < 2000) nextErrors.year = 'Choose a valid year.';

    setErrors(nextErrors);
    return {
      valid: Object.keys(nextErrors).length === 0,
      limit: limitResult.paise,
      month,
      year,
    };
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setServerError('');
    const { valid, limit, month, year } = validate();
    if (!valid) return;

    const payload = {
      category: form.category.trim(),
      limit,
      month,
      year,
    };

    setSubmitting(true);

    try {
      const saved = budget
        ? await budgetApi.update(budget._id, payload)
        : await budgetApi.create(payload);
      toast.success(budget ? 'Budget updated.' : 'Budget created.');
      onSaved(saved);
      onClose();
    } catch (error) {
      const message = getApiError(error, 'Could not save this budget.');
      setServerError(message);
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  const years = getYearOptions();

  return (
    <Modal
      open={open}
      onClose={submitting ? () => {} : onClose}
      title={budget ? 'Edit budget' : 'Create a monthly budget'}
      description="Set a category limit for a month. Spending is calculated automatically."
    >
      <form className="form" onSubmit={handleSubmit} noValidate>
        {serverError && (
          <p className="form-error form-error--block" role="alert">
            {serverError}
          </p>
        )}

        <div className="field">
          <label htmlFor="budget-category">Category</label>
          <input
            id="budget-category"
            type="text"
            list="budget-category-options"
            placeholder="e.g. Food & groceries"
            value={form.category}
            onChange={update('category')}
            aria-invalid={Boolean(errors.category)}
            aria-describedby={errors.category ? 'budget-category-error' : undefined}
            autoComplete="off"
            maxLength={50}
          />
          <datalist id="budget-category-options">
            {CATEGORY_SUGGESTIONS.map((category) => (
              <option key={category} value={category} />
            ))}
          </datalist>
          {errors.category && (
            <p className="form-error" id="budget-category-error">
              {errors.category}
            </p>
          )}
        </div>

        <div className="field">
          <label htmlFor="budget-limit">Monthly limit (₹)</label>
          <input
            id="budget-limit"
            type="text"
            inputMode="decimal"
            placeholder="0.00"
            value={form.limit}
            onChange={update('limit')}
            aria-invalid={Boolean(errors.limit)}
            aria-describedby={errors.limit ? 'budget-limit-error' : undefined}
            autoComplete="off"
          />
          {errors.limit && (
            <p className="form-error" id="budget-limit-error">
              {errors.limit}
            </p>
          )}
        </div>

        <div className="form-grid">
          <div className="field">
            <label htmlFor="budget-month">Month</label>
            <select id="budget-month" value={form.month} onChange={update('month')}>
              {MONTH_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            {errors.month && <p className="form-error">{errors.month}</p>}
          </div>

          <div className="field">
            <label htmlFor="budget-year">Year</label>
            <select id="budget-year" value={form.year} onChange={update('year')}>
              {years.map((year) => (
                <option key={year} value={year}>
                  {year}
                </option>
              ))}
            </select>
            {errors.year && <p className="form-error">{errors.year}</p>}
          </div>
        </div>

        <div className="modal__actions">
          <button type="button" className="btn btn-secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? (
              <InlineLoader label="Saving budget" />
            ) : budget ? (
              <Save size={16} aria-hidden="true" />
            ) : (
              <Plus size={16} aria-hidden="true" />
            )}
            {submitting ? 'Saving…' : budget ? 'Save changes' : 'Create budget'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
