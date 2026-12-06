const { EventEmitter } = require('events');

const BUDGET_ALERT_EVENT = 'budget:alert';

const budgetEvents = new EventEmitter();
budgetEvents.setMaxListeners(20);

module.exports = { BUDGET_ALERT_EVENT, budgetEvents };
