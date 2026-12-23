/** Small bars whose values are written next to them, so the pictures are never the only way. */
export function Bars(props: {
  max: number;
  rows: { label: string; value: number; tone: string }[];
}) {
  return (
    <ul className="patterns-bars">
      {props.rows.map((row) => (
        <li key={row.label} title={`${row.label}: ${row.value.toFixed(1)}`}>
          <span>{row.label}</span>
          <span className="patterns-track" aria-hidden="true">
            <span
              className="patterns-fill"
              data-tone={row.tone}
              style={{ width: `${(row.value / props.max) * 100}%` }}
            />
          </span>
          <strong>{row.value.toFixed(1)}</strong>
        </li>
      ))}
    </ul>
  );
}

export function Columns(props: {
  label: string;
  columns: { key: number; label: string; value: number; title: string }[];
}) {
  const max = Math.max(1, ...props.columns.map((c) => c.value));
  return (
    <ul className="patterns-columns" aria-label={props.label}>
      {props.columns.map((column) => (
        <li key={column.key} title={column.title} aria-label={column.title}>
          <strong>{column.value || '·'}</strong>
          <span className="patterns-pillar" aria-hidden="true">
            <span style={{ height: `${(column.value / max) * 100}%` }} />
          </span>
          <span>{column.label}</span>
        </li>
      ))}
    </ul>
  );
}
