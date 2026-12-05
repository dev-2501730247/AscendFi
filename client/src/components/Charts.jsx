import { useId } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatCompactCurrency, formatCurrency, formatPercent } from '../utils/format';
import { useReducedMotion } from '../hooks/useReducedMotion';

const DASH = '4 6';
export const CATEGORY_COLORS = [
  'var(--chart-1)',
  'var(--chart-2)',
  'var(--chart-3)',
  'var(--chart-4)',
  'var(--chart-5)',
  'var(--chart-6)',
];

const FlowTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;

  return (
    <div className="chart-tooltip">
      <p className="chart-tooltip__label">{label}</p>
      {payload.map((entry) => (
        <div key={entry.dataKey} className="chart-tooltip__row">
          <span>
            <i style={{ background: entry.color }} aria-hidden="true" />
            {entry.dataKey === 'income' ? 'Income' : 'Expenses'}
          </span>
          <strong>{formatCurrency(entry.value)}</strong>
        </div>
      ))}
    </div>
  );
};

const CategoryTooltip = ({ active, payload, total }) => {
  if (!active || !payload?.length) return null;
  const item = payload[0].payload;
  const percentage = total > 0 ? (item.total / total) * 100 : 0;

  return (
    <div className="chart-tooltip">
      <p className="chart-tooltip__label">{item.category}</p>
      <div className="chart-tooltip__row">
        <span>Amount</span>
        <strong>{formatCurrency(item.total)}</strong>
      </div>
      <div className="chart-tooltip__row">
        <span>Share</span>
        <strong>{formatPercent(percentage)}%</strong>
      </div>
    </div>
  );
};

export const CashFlowChart = ({ data, height = 260, label = 'Income versus expenses' }) => {
  const reducedMotion = useReducedMotion();
  const gradientId = useId().replace(/:/g, '');

  return (
    <div
      className="chart chart--flow"
      style={{ height }}
      role="img"
      aria-label={`${label}. ${data.length} month${data.length === 1 ? '' : 's'} shown.`}
    >
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 12, right: 8, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id={`income-${gradientId}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--income)" stopOpacity={0.2} />
              <stop offset="100%" stopColor="var(--income)" stopOpacity={0} />
            </linearGradient>
            <linearGradient id={`expense-${gradientId}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--expense)" stopOpacity={0.17} />
              <stop offset="100%" stopColor="var(--expense)" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid
            stroke="var(--chart-grid)"
            strokeDasharray={DASH}
            vertical={false}
          />
          <XAxis
            dataKey="label"
            tickLine={false}
            axisLine={false}
            tick={{ fill: 'var(--text-muted)', fontSize: 12 }}
            dy={8}
          />
          <YAxis
            width={62}
            tickLine={false}
            axisLine={false}
            tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
            tickFormatter={formatCompactCurrency}
          />
          <Tooltip
            content={<FlowTooltip />}
            cursor={{ stroke: 'var(--border-strong)', strokeDasharray: DASH }}
          />
          <Area
            type="monotone"
            dataKey="income"
            name="Income"
            stroke="var(--income)"
            strokeWidth={2.2}
            fill={`url(#income-${gradientId})`}
            dot={false}
            activeDot={{ r: 4, strokeWidth: 2, stroke: 'var(--surface)' }}
            isAnimationActive={!reducedMotion}
          />
          <Area
            type="monotone"
            dataKey="expenses"
            name="Expenses"
            stroke="var(--expense)"
            strokeWidth={2.2}
            fill={`url(#expense-${gradientId})`}
            dot={false}
            activeDot={{ r: 4, strokeWidth: 2, stroke: 'var(--surface)' }}
            isAnimationActive={!reducedMotion}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
};

export const CategoryDonut = ({ data, total, height = 250 }) => {
  const reducedMotion = useReducedMotion();

  return (
    <div
      className="chart chart--donut"
      style={{ height }}
      role="img"
      aria-label={`Expense breakdown across ${data.length} categories.`}
    >
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            dataKey="total"
            nameKey="category"
            cx="50%"
            cy="50%"
            innerRadius="62%"
            outerRadius="86%"
            paddingAngle={2}
            stroke="var(--surface)"
            strokeWidth={2}
            isAnimationActive={!reducedMotion}
          >
            {data.map((entry, index) => (
              <Cell
                key={entry.category}
                fill={CATEGORY_COLORS[index % CATEGORY_COLORS.length]}
              />
            ))}
          </Pie>
          <Tooltip content={<CategoryTooltip total={total} />} />
        </PieChart>
      </ResponsiveContainer>
      <div className="donut-center" aria-hidden="true">
        <span>Total spent</span>
        <strong>{formatCurrency(total)}</strong>
      </div>
    </div>
  );
};
