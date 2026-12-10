'use client'

import {
  Bold,
  Code,
  Eye,
  EyeOff,
  HelpCircle,
  Italic,
  Link,
  List,
  ListOrdered,
  type LucideIcon,
  Maximize2,
  Minimize2,
  Quote,
  Strikethrough,
} from 'lucide-react'
import { type ComponentProps, type Ref, useId, useImperativeHandle, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { MarkdownRenderer } from '@/components/ui'
import { cn } from '@/lib/utils'
import { FieldShell, type FieldSize, getFieldControlClassName } from './FieldShell'
import { MarkdownToolbarButton } from './MarkdownToolbarButton'

interface FormatButton {
  title: string
  icon: LucideIcon
  sample: string
  startsGroup?: boolean
}

interface InlineFormat extends FormatButton {
  before: string
  after: string
}

interface LineFormat extends FormatButton {
  getLinePrefix: (index: number) => string
}

type Format = InlineFormat | LineFormat

const FORMATS: Format[] = [
  { title: 'Bold', icon: Bold, before: '**', after: '**', sample: 'bold text' },
  { title: 'Italic', icon: Italic, before: '*', after: '*', sample: 'italic text' },
  {
    title: 'Strikethrough',
    icon: Strikethrough,
    before: '~~',
    after: '~~',
    sample: 'strikethrough text',
  },
  {
    title: 'Link',
    icon: Link,
    before: '[',
    after: '](https://example.com)',
    sample: 'link text',
    startsGroup: true,
  },
  { title: 'Inline Code', icon: Code, before: '`', after: '`', sample: 'code' },
  {
    title: 'Bullet List',
    icon: List,
    getLinePrefix: () => '- ',
    sample: 'list item',
    startsGroup: true,
  },
  {
    title: 'Numbered List',
    icon: ListOrdered,
    getLinePrefix: (index) => `${index + 1}. `,
    sample: 'list item',
  },
  { title: 'Quote', icon: Quote, getLinePrefix: () => '> ', sample: 'quoted text' },
]

const EXPANDED_HEIGHT = '37.5rem'

interface Props
  extends Pick<
    ComponentProps<'textarea'>,
    'name' | 'placeholder' | 'maxLength' | 'disabled' | 'onBlur' | 'onKeyDown'
  > {
  ref?: Ref<{ focus: () => void }>
  id?: string
  value?: string | null
  onChange: (value: string) => void
  rows?: number
  size?: FieldSize
  label?: string
  error?: string
}

export function MarkdownEditor({ ref, ...props }: Props) {
  const generatedId = useId()
  const id = props.id ?? generatedId
  const errorId = `${id}-error`
  const helpId = `${id}-help`
  const [isPreview, setIsPreview] = useState(false)
  const [isHelpOpen, setIsHelpOpen] = useState(false)
  const [isExpanded, setIsExpanded] = useState(false)
  const textAreaRef = useRef<HTMLTextAreaElement>(null)
  useImperativeHandle(
    ref,
    () => ({
      focus: () => {
        // A hidden field can't get the focus, so the preview has to be gone first.
        flushSync(() => setIsPreview(false))
        textAreaRef.current?.focus()
      },
    }),
    [],
  )

  const text = props.value ?? ''
  const height = `${(props.rows ?? 4) * 1.5 + 1}rem`

  function applyFormat(format: Format) {
    const textArea = textAreaRef.current
    if (!textArea) return

    const formatted = formatText(format, text, textArea.selectionStart, textArea.selectionEnd)
    props.onChange(formatted.text)

    // The cursor can only be placed once the new text is in the field.
    setTimeout(() => {
      textArea.focus()
      textArea.setSelectionRange(formatted.cursor, formatted.cursor)
    }, 0)
  }

  return (
    <div className="space-y-2">
      {props.label && (
        <label htmlFor={id} className="block text-sm font-medium text-gray-700 dark:text-gray-300">
          {props.label}
        </label>
      )}

      <FieldShell className="flex-col items-stretch overflow-hidden">
        <div className="flex items-center gap-1 border-b border-gray-200 bg-gray-50 px-2 py-1 dark:border-gray-700 dark:bg-gray-900">
          <div
            role="toolbar"
            aria-label="Formatting"
            aria-controls={id}
            className="flex min-w-0 flex-1 items-center overflow-x-auto"
          >
            {FORMATS.map((format) => (
              <MarkdownToolbarButton
                key={format.title}
                title={format.title}
                icon={format.icon}
                disabled={props.disabled || isPreview}
                onClick={() => applyFormat(format)}
                className={cn(format.startsGroup && 'ml-2')}
              />
            ))}
          </div>
          <MarkdownToolbarButton
            title={isExpanded ? 'Collapse editor' : 'Expand editor'}
            icon={isExpanded ? Minimize2 : Maximize2}
            onClick={() => setIsExpanded(!isExpanded)}
          />
          <MarkdownToolbarButton
            title={isPreview ? 'Edit the text' : 'Preview the text'}
            icon={isPreview ? EyeOff : Eye}
            onClick={() => setIsPreview(!isPreview)}
            className="px-2"
          >
            {isPreview ? 'Edit' : 'Preview'}
          </MarkdownToolbarButton>
          <MarkdownToolbarButton
            title="Markdown Help"
            icon={HelpCircle}
            aria-expanded={isHelpOpen}
            aria-controls={helpId}
            onClick={() => setIsHelpOpen(!isHelpOpen)}
          />
        </div>

        <div
          className="resize-y overflow-hidden"
          style={{ height: isExpanded ? EXPANDED_HEIGHT : height, minHeight: height }}
        >
          {isPreview && (
            <div className="h-full overflow-y-auto p-3">
              {text.trim() ? (
                <MarkdownRenderer content={text} />
              ) : (
                <p className="text-gray-500 italic dark:text-gray-400">Nothing to preview</p>
              )}
            </div>
          )}
          {/* Stays mounted under the preview to keep the cursor and the undo history. */}
          <textarea
            ref={textAreaRef}
            id={id}
            name={props.name}
            value={text}
            onChange={(event) => props.onChange(event.target.value)}
            onBlur={props.onBlur}
            onKeyDown={props.onKeyDown}
            placeholder={props.placeholder ?? 'Write your comment...'}
            maxLength={props.maxLength}
            disabled={props.disabled}
            aria-invalid={props.error ? true : undefined}
            aria-describedby={props.error ? errorId : undefined}
            className={cn(
              getFieldControlClassName({ size: props.size }),
              'h-full resize-none',
              isPreview ? 'hidden' : 'block',
            )}
          />
        </div>
      </FieldShell>

      {isHelpOpen && <FormattingHelp id={helpId} />}

      <div className="flex justify-between gap-4 text-xs">
        {props.error && (
          <p id={errorId} className="text-red-600 dark:text-red-400">
            {props.error}
          </p>
        )}
        {props.maxLength && (
          <span className={cn('ml-auto', getCountColor(text.length / props.maxLength))}>
            {text.length}/{props.maxLength}
          </span>
        )}
      </div>
    </div>
  )
}

function formatText(format: Format, text: string, start: number, end: number) {
  if ('getLinePrefix' in format) return formatLines(format, text, start, end)

  const content = format.before + (text.slice(start, end) || format.sample)
  return {
    text: text.slice(0, start) + content + format.after + text.slice(end),
    cursor: start + content.length,
  }
}

function formatLines(format: LineFormat, text: string, start: number, end: number) {
  const firstLineStart = text.slice(0, start).lastIndexOf('\n') + 1
  // Selecting a whole line includes its line break, which must not add the next line.
  const selectionEnd = end > start && text[end - 1] === '\n' ? end - 1 : end
  const nextLineBreak = text.indexOf('\n', selectionEnd)
  const lastLineEnd = nextLineBreak === -1 ? text.length : nextLineBreak
  const content = (text.slice(firstLineStart, lastLineEnd) || format.sample)
    .split('\n')
    .map((line, index) => format.getLinePrefix(index) + line)
    .join('\n')
  return {
    text: text.slice(0, firstLineStart) + content + text.slice(lastLineEnd),
    cursor: firstLineStart + content.length,
  }
}

function getCountColor(usage: number) {
  if (usage > 1) return 'font-medium text-red-600 dark:text-red-400'
  if (usage > 0.9) return 'text-orange-600 dark:text-orange-400'
  return 'text-gray-500 dark:text-gray-400'
}

function FormattingHelp(props: { id: string }) {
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
