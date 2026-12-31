'use client'

import { type KeyboardEvent, type ReactNode, useEffect, useId, useRef, useState } from 'react'
import { findTypedChoice } from './find-typed-choice'
import { PickerOption } from './PickerOption'

const TYPING_PAUSE_MS = 700
const PAGE_STEP = 8

export interface SelectChoice<TValue extends string = string> {
  value: TValue
  label: string
  description?: string
  detail?: string | null
  sample?: ReactNode
}

interface Props<TValue extends string> {
  label: string
  options: readonly SelectChoice<TValue>[]
  value: string | null | undefined
  initialTyped: string
  onPick: (value: TValue) => void
}

export function ChoiceList<TValue extends string>(props: Props<TValue>) {
  const { options, value, initialTyped } = props
  const listId = useId()
  const listRef = useRef<HTMLDivElement>(null)
  const typed = useRef({ text: initialTyped, at: 0 })
  const chosenIndex = options.findIndex((option) => option.value === value)
  const [activeIndex, setActiveIndex] = useState(() => {
    const typedIndex = findTypedChoice(options, initialTyped, chosenIndex)
    return typedIndex >= 0 ? typedIndex : Math.max(chosenIndex, 0)
  })
  const openedAt = useRef(activeIndex)
  const getRowId = (index: number) => `${listId}-${index}`

  useEffect(() => {
    typed.current.at = performance.now()
    listRef.current?.children[openedAt.current]?.scrollIntoView({ block: 'nearest' })
  }, [])

  function activate(index: number) {
    const next = Math.min(Math.max(index, 0), options.length - 1)
    setActiveIndex(next)
    listRef.current?.children[next]?.scrollIntoView({ block: 'nearest' })
  }

  function pickActive() {
    const option = options[activeIndex]
    if (option) props.onPick(option.value)
  }

  function type(character: string, isContinued: boolean) {
    const text = isContinued ? typed.current.text + character : character
    typed.current = { text, at: performance.now() }
    const match = findTypedChoice(options, text, activeIndex)
    if (match >= 0) activate(match)
  }

  function handleKeyDown(event: KeyboardEvent) {
    if (event.ctrlKey || event.metaKey || event.altKey) return
    const isTyping =
      typed.current.text !== '' && performance.now() - typed.current.at < TYPING_PAUSE_MS
    if (event.key.length === 1 && (event.key !== ' ' || isTyping)) type(event.key, isTyping)
    else if (event.key === 'Enter' || event.key === ' ') pickActive()
    else if (event.key === 'ArrowDown') activate(activeIndex + 1)
    else if (event.key === 'ArrowUp') activate(activeIndex - 1)
    else if (event.key === 'PageDown') activate(activeIndex + PAGE_STEP)
    else if (event.key === 'PageUp') activate(activeIndex - PAGE_STEP)
    else if (event.key === 'Home') activate(0)
    else if (event.key === 'End') activate(options.length - 1)
    else return
    event.preventDefault()
  }

  return (
    <div
      ref={listRef}
      role="listbox"
      tabIndex={0}
      aria-label={props.label}
      aria-activedescendant={getRowId(activeIndex)}
      onKeyDown={handleKeyDown}
      className="scrollbar-native-thin min-h-0 flex-1 overflow-y-auto overscroll-contain p-1.5 outline-hidden"
    >
      {options.map((option, index) => (
        <PickerOption
          key={option.value}
          id={getRowId(index)}
          name={option.label}
          description={option.description}
          detail={option.detail}
          sample={option.sample}
          position={index + 1}
          total={options.length}
          isActive={index === activeIndex}
          isSelected={option.value === value}
          onHover={() => setActiveIndex(index)}
          onPick={() => props.onPick(option.value)}
        />
      ))}
    </div>
  )
}
