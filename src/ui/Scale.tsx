/** A row of numbers that answers with one tap, with words at both ends. */
export function Scale(props: {
  from: number;
  to: number;
  ends: readonly string[];
  label: string;
  value?: number | null;
  onPick: (value: number) => void;
}) {
  const values = Array.from({ length: props.to - props.from + 1 }, (_, i) => props.from + i);
  return (
    <div className="scale" role="group" aria-label={props.label}>
      <div className={values.length > 5 ? 'numbers long' : 'numbers'}>
        {values.map((n) => (
          <button
            key={n}
            aria-pressed={props.value === undefined ? undefined : props.value === n}
            onClick={() => props.onPick(n)}
          >
            {n}
          </button>
        ))}
      </div>
      <div className="ends">
        <span>{props.ends[0]}</span>
        <span>{props.ends[1]}</span>
      </div>
    </div>
  );
}
