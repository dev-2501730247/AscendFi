export const CATEGORY_SUGGESTIONS = [
  'Food & groceries',
  'Transport',
  'Shopping',
  'Housing',
  'Utilities',
  'Health',
  'Entertainment',
  'Education',
  'Salary',
  'Freelance',
  'Investments',
  'Other',
];

export const MONTH_OPTIONS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
].map((label, index) => ({ label, value: index + 1 }));

export const getYearOptions = (back = 5, forward = 1) => {
  const current = new Date().getFullYear();
  const years = [];
  for (let year = current - back; year <= current + forward; year += 1) {
    years.push(year);
  }
  return years;
};

export const DASHBOARD_PERIODS = [
  { value: 'month', label: 'This month' },
  { value: 'last-month', label: 'Last month' },
  { value: 'year', label: 'This year' },
  { value: 'all', label: 'All time' },
];

export const getDashboardPeriodQuery = (period) => {
  const now = new Date();

  if (period === 'month') {
    return { month: now.getMonth() + 1, year: now.getFullYear() };
  }

  if (period === 'last-month') {
    const previous = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    return { month: previous.getMonth() + 1, year: previous.getFullYear() };
  }

  if (period === 'year') {
    return { year: now.getFullYear() };
  }

  return {};
};

export const PAGE_SIZE_OPTIONS = [10, 20, 50];
