interface Props {
  id: string
}

export function FormattingHelp(props: Props) {
  return (
    <div
      id={props.id}
      className="rounded-lg border border-gray-200 bg-gray-50 p-3 text-xs text-gray-600 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-400"
    >
      <p className="mb-2 font-medium text-gray-800 dark:text-gray-200">Markdown Formatting:</p>
      <ul className="grid grid-cols-2 gap-2">
        <li>
          <code>**bold**</code> → <strong>bold</strong>
        </li>
        <li>
          <code>*italic*</code> → <em>italic</em>
        </li>
        <li>
          <code>~~strike~~</code> → <del>strike</del>
        </li>
        <li>
          <code>`code`</code> → <code>code</code>
        </li>
        <li>
          <code>[link](url)</code> → link
        </li>
        <li>
          <code>- item</code> → • item
        </li>
        <li>
          <code>1. item</code> → 1. item
        </li>
        <li>
          <code>&gt; quote</code> → blockquote
        </li>
      </ul>
    </div>
  )
}
