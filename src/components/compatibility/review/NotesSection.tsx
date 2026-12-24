interface Props {
  notes: string | null
}

export function NotesSection(props: Props) {
  if (!props.notes) return null

  return (
    <div>
      <h3 className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-2">Notes</h3>
      <p className="text-gray-900 dark:text-white whitespace-pre-wrap">{props.notes}</p>
    </div>
  )
}
