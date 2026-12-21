import { ChevronDown, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { type RouterOutput } from '@/types/trpc'
import { ApiClientEndpointRows } from './ApiClientEndpointRows'
import { UsageCells } from './UsageCells'

interface Props {
  usage: RouterOutput['apiClientUsage']['clients'][number]
}

export function ApiClientRow(props: Props) {
  const [isExpanded, setIsExpanded] = useState(false)
  const Icon = isExpanded ? ChevronDown : ChevronRight

  return (
    <>
      <tr>
        <th scope="row" className="px-4 py-3 text-left">
          <button
            type="button"
            aria-expanded={isExpanded}
            className="flex items-center gap-2 text-sm font-medium text-gray-900 dark:text-gray-100"
            onClick={() => setIsExpanded(!isExpanded)}
          >
            <Icon className="size-4 shrink-0 text-gray-500" aria-hidden />
            {props.usage.client}
          </button>
        </th>
        <UsageCells calls={props.usage.calls} lastCalledOn={props.usage.lastCalledOn} />
      </tr>
      {isExpanded ? <ApiClientEndpointRows client={props.usage.client} /> : null}
    </>
  )
}
