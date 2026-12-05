import { ChevronLeft, ChevronRight } from 'lucide-react';
import { MONTH_OPTIONS } from '../utils/constants';

const getYears = (selectedYear) => {
  const current = new Date().getFullYear();
  const years = new Set();
  for (let year = current - 6; year <= current + 1; year += 1) years.add(year);
  years.add(Number(selectedYear));
  return [...years].sort((a, b) => a - b);
};

export const MonthYearPicker = ({ month, year, onChange, label = 'Budget period' }) => {
  const years = getYears(year);

  const shift = (direction) => {
    let nextMonth = Number(month) + direction;
    let nextYear = Number(year);

    if (nextMonth < 1) {
      nextMonth = 12;
      nextYear -= 1;
    } else if (nextMonth > 12) {
      nextMonth = 1;
      nextYear += 1;
    }

    onChange({ month: nextMonth, year: nextYear });
  };

  return (
    <div className="month-picker" role="group" aria-label={label}>
      <button
        type="button"
        className="icon-btn month-picker__arrow"
        onClick={() => shift(-1)}
        aria-label="Previous month"
      >
        <ChevronLeft size={18} aria-hidden="true" />
      </button>
      <div className="month-picker__selects">
        <label className="sr-only" htmlFor="month-picker-month">
          Month
        </label>
        <select
          id="month-picker-month"
          value={month}
          onChange={(event) => onChange({ month: Number(event.target.value), year })}
        >
          {MONTH_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <label className="sr-only" htmlFor="month-picker-year">
          Year
        </label>
        <select
          id="month-picker-year"
          value={year}
          onChange={(event) => onChange({ month, year: Number(event.target.value) })}
        >
          {years.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      </div>
      <button
        type="button"
        className="icon-btn month-picker__arrow"
        onClick={() => shift(1)}
        aria-label="Next month"
      >
        <ChevronRight size={18} aria-hidden="true" />
      </button>
    </div>
  );
};
