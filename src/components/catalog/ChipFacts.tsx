interface Props {
  chip: {
    maker: string
    process: string | null
    graphics: string | null
    architecture: string | null
  }
  /** Left out where the page already says it. */
  deviceCount?: number
  className?: string
}

/** What is known about a chip. A missing fact is left out. */
export function ChipFacts(props: Props) {
  const { chip, deviceCount } = props
  const facts = [
    { label: 'Chip maker', value: chip.maker },
    { label: 'Process', value: chip.process },
    { label: 'Graphics', value: chip.graphics },
    { label: 'Architecture', value: chip.architecture },
    { label: 'Devices with this chip', value: deviceCount?.toLocaleString('en') },
  ].filter((fact) => fact.value)

  return (
    <dl className={props.className}>
      {facts.map((fact) => (
        <div key={fact.label}>
          <dt className="text-sm text-soft">{fact.label}</dt>
          <dd className="font-semibold wrap-anywhere tabular-nums">{fact.value}</dd>
        </div>
      ))}
    </dl>
  )
}
