'use client'

import { Plus } from 'lucide-react'
import { type ReactNode, useEffect, useMemo, useState } from 'react'
import { useFormContext, useWatch } from 'react-hook-form'
import { type RenderedCustomField } from '@/app/listings/components/shared/CustomFieldRenderer'
import { Autocomplete, Card, Section, SegmentedControl } from '@/components/ui'
import { getAnswerName } from './report-errors'
import { type ReportResultValues } from './report-form.types'
import { ReportSettingRow } from './ReportSettingRow'
import { groupSettings, isChangedSetting, isListedSetting, type Setting } from './setting-groups'
import { showReportField } from './showReportField'

interface Props {
  title: string
  settings: readonly RenderedCustomField[]
  /** Says where the values come from. */
  origin?: ReactNode
  actions?: ReactNode
}

export function ReportSettings(props: Props) {
  const form = useFormContext<ReportResultValues>()
  const answers = useWatch({ control: form.control, name: 'customFieldValues' })
  const [isAllShown, setIsAllShown] = useState(false)
  const [added, setAdded] = useState<readonly string[]>([])

  const groups = useMemo(() => groupSettings(props.settings), [props.settings])
  const all = groups.flatMap((group) => group.settings)
  const errors = form.formState.errors.customFieldValues
  const listed = all.filter(
    (setting) =>
      isListedSetting(setting, answers) ||
      added.includes(setting.field.id) ||
      Boolean(errors?.[setting.index]),
  )

  // The picker gives the focus back to its button first.
  const lastAdded = all.find((setting) => setting.field.id === added.at(-1))
  const lastAddedName = lastAdded && getAnswerName(lastAdded.index)
  useEffect(() => {
    if (!lastAddedName) return
    const timer = setTimeout(() => showReportField(lastAddedName))
    return () => clearTimeout(timer)
  }, [lastAddedName])

  if (all.length === 0) return null

  function reset({ index, field }: Setting<RenderedCustomField>) {
    setAdded((current) => current.filter((id) => id !== field.id))
    form.setValue(getAnswerName(index), field.defaultValue ?? null, {
      shouldDirty: true,
      shouldValidate: form.formState.isSubmitted,
    })
  }

  function renderRow(setting: Setting<RenderedCustomField>) {
    const canReset = added.includes(setting.field.id) || isChangedSetting(setting, answers)

    return (
      <ReportSettingRow
        key={setting.field.id}
        setting={setting}
        onReset={canReset ? () => reset(setting) : undefined}
      />
    )
  }

  return (
    <Section
      title={props.title}
      actions={
        <SegmentedControl
          label="Settings shown"
          options={[
            { value: 'changed', label: 'Changed', count: listed.length },
            { value: 'all', label: 'All', count: all.length },
          ]}
          value={isAllShown ? 'all' : 'changed'}
          onChange={(shown) => setIsAllShown(shown === 'all')}
        />
      }
    >
      <Card className="divide-y divide-line py-1 desk:py-1.5">
        {(props.origin || props.actions) && (
          <div className="flex flex-wrap items-center gap-3 py-3.5">
            <div className="mr-auto text-soft">{props.origin}</div>
            {props.actions}
          </div>
        )}
        {isAllShown ? (
          groups.map((group) => (
            <div key={group.id} className="py-3.5">
              <h3 className="font-semibold">{group.name}</h3>
              <div className="divide-y divide-line">{group.settings.map(renderRow)}</div>
            </div>
          ))
        ) : (
          <>
            {listed.map(renderRow)}
            {listed.length < all.length && (
              <div className="py-3.5">
                <Autocomplete
                  aria-label="Add a changed setting"
                  value={null}
                  onChange={(id) => id && setAdded([...added.filter((other) => other !== id), id])}
                  options={all
                    .filter((setting) => !listed.includes(setting))
                    .map(({ field }) => ({
                      id: field.id,
                      name: field.label,
                      description: field.category?.name,
                    }))}
                  leftIcon={<Plus aria-hidden className="size-5" />}
                  placeholder="Add a changed setting"
                  searchPlaceholder={`Search ${all.length} settings`}
                  emptyMessage={<p>No setting found.</p>}
                />
              </div>
            )}
          </>
        )}
      </Card>
    </Section>
  )
}
