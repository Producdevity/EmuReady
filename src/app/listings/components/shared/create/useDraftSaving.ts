'use client'

import { useSearchParams } from 'next/navigation'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { type ListingType } from '@/schemas/common'
import { forgetLinkConfig, getLinkKey } from './link-storage'
import { type CustomFieldAnswers, type NewReportForm } from './report-create.types'
import { type ReportDraft } from './report-draft.schemas'
import { useReportDraft } from './useReportDraft'

const SAVE_DELAY_MS = 300

interface Params {
  form: NewReportForm
  reportType: ListingType
  userId: string
  openedDraft: ReportDraft | null
  lacksLinkSettings: boolean
  choices: Pick<ReportDraft, 'game' | 'emulator' | 'device' | 'pcParts'>
  hasChangedSettings: (answers: CustomFieldAnswers) => boolean
}

export function useDraftSaving(params: Params) {
  const { form, openedDraft } = params
  const searchParams = useSearchParams()
  const store = useReportDraft(params.userId, params.reportType)
  const [status, setStatus] = useState<'opened' | 'saved' | null>(openedDraft && 'opened')
  const isFinished = useRef(false)
  const savedContent = useRef(openedDraft && getContent(openedDraft))

  function hasContentToKeep() {
    const { performanceId, notes, customFieldValues } = form.getValues()
    return Boolean(
      performanceId || notes?.trim() || params.hasChangedSettings(customFieldValues ?? []),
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

    if (openedDraft || hasContentToKeep()) {
      const linkKey = params.lacksLinkSettings ? null : getLinkKey(searchParams)
      const isSaved = store.save({ ...next, linkKey, savedAt: new Date() })
      if (isSaved) savedContent.current = content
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
    discard: () => {
      isFinished.current = true
      store.clear()
    },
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

function getContent(draft: Omit<ReportDraft, 'savedAt' | 'linkKey'>): string {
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
