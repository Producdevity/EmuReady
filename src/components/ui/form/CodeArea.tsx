import { type ComponentProps } from 'react'
import { cn } from '@/lib/utils'

interface Props extends Omit<
  ComponentProps<'textarea'>,
  'children' | 'value' | 'rows' | 'wrap' | 'spellCheck'
> {
  value: string
}

/** A text field for code, with line numbers. */
export function CodeArea(props: Props) {
  const { value, className, ...textAreaProps } = props
  const lineCount = value.split('\n').length

  return (
    <div
      className={cn(
        'max-h-[70vh] min-h-60 overflow-y-auto rounded-list bg-well font-mono text-sm/6 text-ink shadow-sunken contrast-line has-disabled:bg-ink/5 has-disabled:text-soft has-disabled:shadow-none focus-within:ring-[2.5px] focus-within:ring-accent has-aria-invalid:ring-2 has-aria-invalid:ring-danger pointer-coarse:text-base/6',
        className,
      )}
    >
      <div className="flex min-h-60 py-4">
        <div
          aria-hidden
          className="w-13 shrink-0 pr-3 text-right whitespace-pre text-soft select-none"
        >
          {Array.from({ length: lineCount }, (_, index) => index + 1).join('\n')}
        </div>
        <textarea
          {...textAreaProps}
          value={value}
          rows={lineCount}
          wrap="off"
          spellCheck={false}
          autoCapitalize="off"
          autoComplete="off"
          className="min-w-0 flex-1 resize-none overflow-y-hidden bg-transparent pr-4 outline-none disabled:cursor-not-allowed"
        />
      </div>
    </div>
  )
}
