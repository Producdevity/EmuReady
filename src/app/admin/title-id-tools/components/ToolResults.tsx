import { type ReactNode, useState } from 'react'
import { AdminErrorState } from '@/components/admin'
import { CodeArea, EmptyState, ListSkeleton, Section, SegmentedControl } from '@/components/ui'
import getErrorMessage from '@/utils/getErrorMessage'

const VIEWS = [
  { value: 'list', label: 'List' },
  { value: 'json', label: 'JSON' },
] as const

interface Props {
  isLoading: boolean
  error: unknown
  onRetry: () => void
  /** The whole answer. Undefined before the first search. */
  answer: unknown
  isEmpty: boolean
  /** Says what to fill in before the first search. */
  intro: string
  actions?: ReactNode
  /** The answer as a list. */
  children: ReactNode
}

export function ToolResults(props: Props) {
  const [view, setView] = useState<(typeof VIEWS)[number]['value']>('list')
  const hasAnswer = props.answer !== undefined && !props.isLoading && !props.error

  return (
    <Section
      title="Results"
      actions={
        hasAnswer && (
          <>
            {!props.isEmpty && props.actions}
            <SegmentedControl label="View" options={VIEWS} value={view} onChange={setView} />
          </>
        )
      }
    >
      <div aria-live="polite">
        {props.isLoading ? (
          <ListSkeleton rows={4} />
        ) : props.error ? (
          <AdminErrorState
            title="The search failed"
            message={getErrorMessage(props.error)}
            onRetry={props.onRetry}
          />
        ) : props.answer === undefined ? (
          <p className="text-soft">{props.intro}</p>
        ) : view === 'json' ? (
          <CodeArea
            readOnly
            aria-label="The answer as JSON"
            value={JSON.stringify(props.answer, null, 2)}
          />
        ) : props.isEmpty ? (
          <EmptyState title="Nothing found" detail="Try another name." />
        ) : (
          props.children
        )}
      </div>
    </Section>
  )
}
