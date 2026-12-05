import { useEffect, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, Plus, Save } from 'lucide-react';
import { transactionApi } from '../api/transactions';
import { getApiError } from '../api/client';
import { useToast } from '../context/ToastContext';
import { InlineLoader } from './Loading';
import { Modal } from './Modal';
import { CATEGORY_SUGGESTIONS } from '../utils/constants';
import {
  todayInputValue,
  paiseToRupeeInput,
  rupeesToPaise,
} from '../utils/format';

const emptyForm = () => ({
  type: 'expense',
  amount: '',
  category: '',
  description: '',
  date: todayInputValue(),
});

export const TransactionModal = ({ open, onClose, transaction, onSaved }) => {
  const { toast } = useToast();
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;

    if (transaction) {
      setForm({
        type: transaction.type,
        amount: paiseToRupeeInput(transaction.amount),
        category: transaction.category || '',
        description: transaction.description || '',
        date: transaction.date ? transaction.date.slice(0, 10) : todayInputValue(),
      });
    } else {
      setForm(emptyForm());
    }

    setErrors({});
    setServerError('');
    setSubmitting(false);
  }, [open, transaction]);

  const update = (field) => (event) => {
    setForm((current) => ({ ...current, [field]: event.target.value }));
    setErrors((current) => ({ ...current, [field]: '' }));
    setServerError('');
  };

  const validate = () => {
    const nextErrors = {};
    const amountResult = rupeesToPaise(form.amount);

    if (amountResult.error) nextErrors.amount = amountResult.error;

    const category = form.category.trim();
    if (!category) nextErrors.category = 'Choose or enter a category.';
    else if (category.length > 50) nextErrors.category = 'Category must be 50 characters or fewer.';

    if (form.description.trim().length > 500) {
      nextErrors.description = 'Description must be 500 characters or fewer.';
    }

    if (!form.date) nextErrors.date = 'Choose a transaction date.';

    setErrors(nextErrors);
    return { valid: Object.keys(nextErrors).length === 0, amount: amountResult.paise };
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setServerError('');
    const { valid, amount } = validate();
    if (!valid) return;

    const payload = {
      type: form.type,
      amount,
      category: form.category.trim(),
      description: form.description.trim(),
      date: form.date,
    };

    setSubmitting(true);

    try {
      const saved = transaction
        ? await transactionApi.update(transaction._id, payload)
        : await transactionApi.create(payload);

      toast.success(transaction ? 'Transaction updated.' : 'Transaction added.');
      onSaved(saved);
      onClose();
    } catch (error) {
      const message = getApiError(error, 'Could not save this transaction.');
      setServerError(message);
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={submitting ? () => {} : onClose}
      title={transaction ? 'Edit transaction' : 'Add transaction'}
      description="Record income or spending in rupees. AscendFi stores amounts securely in paise."
    >
      <form className="form" onSubmit={handleSubmit} noValidate>
        {serverError && (
          <p className="form-error form-error--block" role="alert">
            {serverError}
          </p>
        )}

        <fieldset className="field">
          <legend>Type</legend>
          <div className="segmented" role="group" aria-label="Transaction type">
            <label className={`segment${form.type === 'expense' ? ' is-active' : ''}`}>
              <input
                type="radio"
                name="transaction-type"
                value="expense"
                checked={form.type === 'expense'}
                onChange={update('type')}
              />
              <ArrowUpRight size={16} aria-hidden="true" />
              Expense
            </label>
            <label className={`segment${form.type === 'income' ? ' is-active' : ''}`}>
              <input
                type="radio"
                name="transaction-type"
                value="income"
                checked={form.type === 'income'}
                onChange={update('type')}
              />
              <ArrowDownLeft size={16} aria-hidden="true" />
              Income
            </label>
          </div>
        </fieldset>

        <div className="form-grid">
          <div className="field">
            <label htmlFor="transaction-amount">Amount (₹)</label>
            <input
              id="transaction-amount"
              name="amount"
              type="text"
              inputMode="decimal"
              placeholder="0.00"
              value={form.amount}
              onChange={update('amount')}
              aria-invalid={Boolean(errors.amount)}
              aria-describedby={errors.amount ? 'transaction-amount-error' : undefined}
              autoComplete="off"
            />
            {errors.amount && (
              <p className="form-error" id="transaction-amount-error">
                {errors.amount}
              </p>
            )}
          </div>

          <div className="field">
            <label htmlFor="transaction-date">Date</label>
            <input
              id="transaction-date"
              name="date"
              type="date"
              value={form.date}
              onChange={update('date')}
              aria-invalid={Boolean(errors.date)}
              aria-describedby={errors.date ? 'transaction-date-error' : undefined}
            />
            {errors.date && (
              <p className="form-error" id="transaction-date-error">
                {errors.date}
              </p>
            )}
          </div>
        </div>

        <div className="field">
          <label htmlFor="transaction-category">Category</label>
          <input
            id="transaction-category"
            name="category"
            type="text"
            list="transaction-category-options"
            placeholder="e.g. Food & groceries"
            value={form.category}
            onChange={update('category')}
            aria-invalid={Boolean(errors.category)}
            aria-describedby={errors.category ? 'transaction-category-error' : undefined}
            autoComplete="off"
            maxLength={50}
          />
          <datalist id="transaction-category-options">
            {CATEGORY_SUGGESTIONS.map((category) => (
              <option key={category} value={category} />
            ))}
          </datalist>
          {errors.category && (
            <p className="form-error" id="transaction-category-error">
              {errors.category}
            </p>
          )}
        </div>

        <div className="field">
          <label htmlFor="transaction-description">
            Description <span className="field__optional">optional</span>
          </label>
          <textarea
            id="transaction-description"
            name="description"
            rows="3"
            placeholder="Add a short note"
            value={form.description}
            onChange={update('description')}
            maxLength={500}
            aria-invalid={Boolean(errors.description)}
            aria-describedby={errors.description ? 'transaction-description-error' : undefined}
          />
          {errors.description && (
            <p className="form-error" id="transaction-description-error">
              {errors.description}
            </p>
          )}
        </div>

        <div className="modal__actions">
          <button type="button" className="btn btn-secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? (
              <InlineLoader label="Saving transaction" />
            ) : transaction ? (
              <Save size={16} aria-hidden="true" />
            ) : (
              <Plus size={16} aria-hidden="true" />
            )}
            {submitting ? 'Saving…' : transaction ? 'Save changes' : 'Add transaction'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
