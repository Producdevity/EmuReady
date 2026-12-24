interface Props {
  details: Record<string, string>
}

export function ReportEditDetails(props: Props) {
  return (
    <div className="rounded-xl bg-well p-4 shadow-sunken">
      <h3 className="mb-2 font-semibold">Report details (read-only)</h3>
      <dl className="space-y-1 text-sm">
        {Object.entries(props.details).map(([label, value]) => (
          <div key={label} className="flex gap-1">
            <dt className="text-soft">{label}:</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}
