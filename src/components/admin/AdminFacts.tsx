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
    <ul className="-mt-1 mb-4.5 grid grid-cols-[auto_auto] justify-start gap-x-6 gap-y-1.5 text-soft sm:flex sm:flex-wrap">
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
