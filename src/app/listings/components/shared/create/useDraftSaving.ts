'use client'

import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { type ListingType } from '@/schemas/common'
import { type CustomFieldAnswers, type NewReportForm } from './report-create.types'
import { type ReportDraft } from './report-draft.schemas'
import { forgetLinkConfig } from './report-link'
import { useReportDraft } from './useReportDraft'

const SAVE_DELAY_MS = 300

interface Params {
  form: NewReportForm
  reportType: ListingType
  userId: string
  openedDraft: ReportDraft | null
  choices: Pick<ReportDraft, 'game' | 'emulator' | 'device' | 'pcParts'>
  hasChangedSettings: (answers: CustomFieldAnswers) => boolean
  hasLinkSettings: boolean
}

export function useDraftSaving(params: Params) {
  const { form, openedDraft } = params
  const store = useReportDraft(params.userId, params.reportType)
  const [status, setStatus] = useState<'opened' | 'saved' | null>(openedDraft && 'opened')
  const isFinished = useRef(false)
  const savedContent = useRef(openedDraft && getContent(openedDraft))
  const isLinkForgotten = useRef(false)

  function hasContentToKeep() {
    const { performanceId, notes, customFieldValues } = form.getValues()
    return Boolean(
      performanceId ||
      notes?.trim() ||
      params.hasChangedSettings(customFieldValues ?? []) ||
      (isLinkForgotten.current && params.hasLinkSettings),
    )
  }

  const save = useEffectEvent(() => {
    if (isFinished.current) return
    const values = form.getValues()
    const next = {
      ...params.choices,
      values: { ...values, customFieldValues: values.customFieldValues ?? [] },
    }
    const content = getContent(next)
    if (content === savedContent.current) return

    if (hasContentToKeep()) {
      savedContent.current = content
      const isSaved = store.save({ ...next, savedAt: new Date() })
      // The draft has the settings now, so a reload opens it instead of the link.
      if (isSaved) {
        forgetLinkConfig()
        isLinkForgotten.current = true
      }
      setStatus(isSaved ? 'saved' : null)
    } else if (savedContent.current) {
      savedContent.current = null
      store.clear()
      setStatus(null)
    }
  })

  const { game, emulator, device, pcParts } = params.choices
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    function saveSoon() {
      clearTimeout(timer)
      timer = setTimeout(save, SAVE_DELAY_MS)
    }
    saveSoon()
    const unsubscribe = form.subscribe({ formState: { values: true }, callback: saveSoon })
    return () => {
      clearTimeout(timer)
      unsubscribe()
    }
  }, [form, game, emulator, device, pcParts, params.reportType])

  return {
    status,
    /** Forgets the draft, and what is still typed while the report is sent. */
    finish: () => {
      isFinished.current = true
      store.clear()
      forgetLinkConfig()
    },
    release: () => {
      if (!savedContent.current) return
      savedContent.current = null
      store.clear()
    },
  }
}

function getContent(draft: Omit<ReportDraft, 'savedAt'>): string {
  const { game, emulator, device, pcParts, values } = draft
  return JSON.stringify([
    game?.id,
    emulator?.id,
    device?.id,
    pcParts.cpu?.id,
    pcParts.gpu?.id,
    values,
  ])
}
