export const ChartLegend = ({ items }) => (
  <div className="chart-legend" aria-label="Chart legend">
    {items.map((item) => (
      <span key={item.label}>
        <i style={{ background: item.color }} aria-hidden="true" />
        {item.label}
      </span>
    ))}
  </div>
);
