import { useState } from 'react'

export type DraftErrors<TDraft> = Partial<Record<keyof TDraft, string>>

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
    check: () => {
      setIsChecked(true)
      return Object.values(errors).every((error) => !error)
    },
  }
}
