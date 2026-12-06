const FORMULA_PREFIX = /^[\t\r\n ]*[=+\-@]/;

const escapeCsvValue = (value) => {
  const stringValue = value === undefined || value === null ? '' : String(value);
  const safeValue = FORMULA_PREFIX.test(stringValue) ? `'${stringValue}` : stringValue;

  return `"${safeValue.replace(/"/g, '""')}"`;
};

const formatCsvDate = (value) => {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return '';
  }

  return date.toISOString().slice(0, 10);
};

const formatCsvAmount = (paise) => (Number(paise) / 100).toFixed(2);

const buildTransactionsCsv = (transactions) => {
  const header = ['Date', 'Description', 'Category', 'Type', 'Amount (INR)'];
  const rows = transactions.map((transaction) => [
    formatCsvDate(transaction.date),
    transaction.description || '',
    transaction.category,
    transaction.type,
    formatCsvAmount(transaction.amount),
  ]);

  return [header, ...rows]
    .map((row) => row.map(escapeCsvValue).join(','))
    .join('\r\n');
};

module.exports = { buildTransactionsCsv, escapeCsvValue };
