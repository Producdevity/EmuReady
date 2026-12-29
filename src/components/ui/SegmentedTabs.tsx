'use client'

import { type LucideIcon } from 'lucide-react'
import { type KeyboardEvent, useId, useRef } from 'react'
import { cn } from '@/lib/utils'
import { type ChoiceSize, choiceBarClassName, getChoiceItemClassName } from './choice-bar'
import { ChoicePad } from './ChoicePad'

interface Tab<TId extends string> {
  id: TId
  label: string
  icon?: LucideIcon
  count?: number
}

interface Props<TId extends string> {
  tabs: readonly Tab<TId>[]
  activeTab: TId
  onTabChange: (tabId: TId) => void
  size?: ChoiceSize
  className?: string
}

export function SegmentedTabs<TId extends string>(props: Props<TId>) {
  const layoutId = useId()
  const listRef = useRef<HTMLDivElement>(null)

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const target = getTargetIndex(event.key, index, props.tabs.length)
    if (target === null) return
    event.preventDefault()
    listRef.current?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[target]?.focus()
  }

  return (
    <div
      ref={listRef}
      role="tablist"
      className={cn(choiceBarClassName, 'select-none print:hidden', props.className)}
    >
      {props.tabs.map((tab, index) => {
        const isActive = props.activeTab === tab.id
        const Icon = tab.icon

        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            tabIndex={isActive ? 0 : -1}
            onClick={() => props.onTabChange(tab.id)}
            onKeyDown={(event) => handleKeyDown(event, index)}
            className={cn(
              getChoiceItemClassName(isActive, props.size),
              'focus-visible:-outline-offset-3',
            )}
          >
            {isActive && <ChoicePad layoutId={layoutId} />}
            {Icon && <Icon aria-hidden className="size-4" />}
            {tab.label}
            {tab.count !== undefined && (
              <>
                {' '}
                <span className="font-medium text-soft tabular-nums">
                  {tab.count.toLocaleString('en')}
                </span>
              </>
            )}
          </button>
        )
      })}
    </div>
  )
}

function getTargetIndex(key: string, index: number, count: number) {
  switch (key) {
    case 'ArrowRight':
      return (index + 1) % count
    case 'ArrowLeft':
      return (index - 1 + count) % count
    case 'Home':
      return 0
    case 'End':
      return count - 1
    default:
      return null
  }
}
