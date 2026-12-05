import { AlertTriangle, Trash2 } from 'lucide-react';
import { Modal } from './Modal';
import { InlineLoader } from './Loading';

export const ConfirmDialog = ({
  open,
  title = 'Delete item?',
  description,
  confirmLabel = 'Delete',
  confirmIcon: ConfirmIcon = Trash2,
  loadingLabel = 'Deleting',
  loading = false,
  onConfirm,
  onClose,
}) => (
  <Modal open={open} onClose={loading ? () => {} : onClose} title={title} size="sm">
    <div className="confirm-dialog">
      <span className="confirm-dialog__icon">
        <AlertTriangle size={22} aria-hidden="true" />
      </span>
      <p>{description || 'This action cannot be undone.'}</p>
      <div className="modal__actions">
        <button type="button" className="btn btn-secondary" onClick={onClose} disabled={loading}>
          Cancel
        </button>
        <button type="button" className="btn btn-danger" onClick={onConfirm} disabled={loading}>
          {loading ? <InlineLoader label={loadingLabel} /> : <ConfirmIcon size={16} aria-hidden="true" />}
          {loading ? `${loadingLabel}…` : confirmLabel}
        </button>
      </div>
    </div>
  </Modal>
);
