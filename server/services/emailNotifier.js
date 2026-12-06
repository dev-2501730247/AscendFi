const User = require('../models/User');
const { BUDGET_ALERT_EVENT, budgetEvents } = require('./budgetEvents');
const { emailService } = require('./emailService');

let activeHandler = null;

const registerBudgetEmailListener = ({ service = emailService } = {}) => {
  if (activeHandler) {
    budgetEvents.off(BUDGET_ALERT_EVENT, activeHandler);
  }

  const handler = async (alert) => {
    if (!alert.emailEligible || !service.isConfigured) {
      return;
    }

    try {
      const user = await User.findById(alert.userId).select('name email').lean();

      if (!user || !user.email) {
        return;
      }

      await service.sendBudgetLimitEmail({
        to: user.email,
        name: user.name,
        alert,
      });
    } catch (error) {
      if (process.env.NODE_ENV !== 'test') {
        console.error(`Budget email delivery failed: ${error.message}`);
      }
    }
  };

  budgetEvents.on(BUDGET_ALERT_EVENT, handler);
  activeHandler = handler;

  return () => {
    if (activeHandler === handler) {
      budgetEvents.off(BUDGET_ALERT_EVENT, handler);
      activeHandler = null;
    }
  };
};

module.exports = { registerBudgetEmailListener };
