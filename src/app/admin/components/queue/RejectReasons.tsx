import { useEffect, useId, useRef } from 'react'
import { Button, TextArea } from '@/components/ui'
import { KeyHint } from '@/components/ui/KeyHint'

interface Props {
  reasons: readonly string[]
  note: string
  hasKeys: boolean
  onNoteChange: (note: string) => void
  onReject: (reason?: string) => void
}

/** Choosing a reason rejects. The note is added to it, or is the reason itself. */
export function RejectReasons(props: Props) {
  const headingId = useId()
  const headingRef = useRef<HTMLHeadingElement>(null)

  useEffect(() => headingRef.current?.focus({ preventScroll: true }), [])

  return (
    <section aria-labelledby={headingId} className="mt-3.5">
      <h3
        ref={headingRef}
        id={headingId}
        tabIndex={-1}
        className="mb-2.5 font-semibold outline-none"
      >
        Choose a reason to reject
      </h3>
      <ul className="inset-lines rounded-list bg-card-face shadow-raised [--line-inset:1rem]">
        {props.reasons.map((reason, index) => (
          <li key={reason} className="first:rounded-t-[inherit] last:rounded-b-[inherit]">
            <button
              type="button"
              onClick={() => props.onReject(reason)}
              aria-keyshortcuts={String(index + 1)}
              className="flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-[inherit] px-4 py-2 text-left font-semibold hover:bg-accent/5"
            >
              <span className="min-w-0 flex-1">{reason}</span>
              {props.hasKeys && <KeyHint name={String(index + 1)} className="text-soft" />}
            </button>
          </li>
        ))}
      </ul>
      <TextArea
        aria-label="Note for the user, optional"
        placeholder="Note for the user, optional"
        rows={2}
        value={props.note}
        onChange={(event) => props.onNoteChange(event.target.value)}
        className="mt-3"
      />
      {props.note.trim() && (
        <Button variant="danger" size="sm" onClick={() => props.onReject()} className="mt-3">
          Reject with only this note
        </Button>
      )}
    </section>
  )
}
