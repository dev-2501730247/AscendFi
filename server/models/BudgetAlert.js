const mongoose = require('mongoose');

const budgetAlertSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    budgetId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Budget',
      required: true,
      index: true,
    },
    threshold: {
      type: Number,
      required: true,
      enum: [80, 100, 101],
    },
  },
  {
    timestamps: true,
  }
);

budgetAlertSchema.index({ budgetId: 1, threshold: 1 }, { unique: true });

module.exports = mongoose.model('BudgetAlert', budgetAlertSchema);
