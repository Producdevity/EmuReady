import { type ReactElement, type ReactNode } from 'react'
import { type OptionResults, type SelectOption } from './types'

interface Props {
  results: OptionResults<SelectOption>
  isEmpty: boolean
  emptyMessage?: ReactElement
}

export function PickerStatus(props: Props) {
  return (
    <output className="block text-sm text-gray-600 *:px-4 *:py-3 empty:hidden dark:text-gray-400">
      {getMessage(props)}
      {props.results.notice && <p>{props.results.notice}</p>}
      {props.results.hasError && (
        <div className="flex items-center justify-between gap-3">
          <span>Couldn&apos;t load the options.</span>
          <button
            type="button"
            onClick={props.results.retry}
            className="min-h-11 rounded-lg px-3 font-medium text-blue-600 hover:underline focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none dark:text-blue-400"
          >
            Try again
          </button>
        </div>
      )}
    </output>
  )
}

function getMessage(props: Props): ReactNode {
  const results = props.results
  if (results.requiredSearchLength) {
    return <p>{`Type at least ${results.requiredSearchLength} characters to search`}</p>
  }
  if (results.isLoading) return <p>Loading...</p>
  if (!props.isEmpty || results.hasError) return null
  return props.emptyMessage ?? <p>No results found.</p>
}
