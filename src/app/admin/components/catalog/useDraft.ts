import { useState } from 'react'

export type DraftErrors<TDraft> = Partial<Record<keyof TDraft, string>>

/** The fields of a form. Errors show after the first attempt to save. */
export function useDraft<TDraft extends object>(
  initial: TDraft,
  findErrors: (draft: TDraft) => DraftErrors<TDraft>,
) {
  const [draft, setDraft] = useState(initial)
  const [isChecked, setIsChecked] = useState(false)
  const errors = findErrors(draft)
  const shownErrors: DraftErrors<TDraft> = isChecked ? errors : {}

  return {
    draft,
    change: (changes: Partial<TDraft>) => setDraft((current) => ({ ...current, ...changes })),
    errors: shownErrors,
    /** Whether everything is filled in. */
    check: () => {
      setIsChecked(true)
      return Object.values(errors).every((error) => !error)
    },
  }
}
