interface Props {
  details: Record<string, string>
}

/** The parts of a report that stay as they are. */
export function ReportEditDetails(props: Props) {
  return (
    <div className="rounded-lg bg-gray-50 p-4 dark:bg-gray-800">
      <h3 className="mb-2 text-sm font-medium text-gray-700 dark:text-gray-300">
        Report details (read-only)
      </h3>
      <dl className="space-y-1 text-sm text-gray-600 dark:text-gray-400">
        {Object.entries(props.details).map(([label, value]) => (
          <div key={label} className="flex gap-1">
            <dt className="font-bold">{label}:</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}
