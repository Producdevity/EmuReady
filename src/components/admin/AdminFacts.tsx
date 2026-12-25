export interface AdminFact {
  /** Undefined while it loads. */
  value: number | undefined
  label: string
}

interface Props {
  facts: readonly AdminFact[]
}

export function AdminFacts(props: Props) {
  return (
    <ul className="-mt-1 mb-4.5 flex flex-wrap gap-x-6 gap-y-1.5 text-soft">
      {props.facts.map((fact) => (
        <li key={fact.label}>
          <span className="font-semibold text-ink tabular-nums">
            {fact.value?.toLocaleString('en') ?? '...'}
          </span>
          {` ${fact.label}`}
        </li>
      ))}
    </ul>
  )
}
