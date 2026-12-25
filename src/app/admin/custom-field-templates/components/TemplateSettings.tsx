import { ChevronDown, ChevronUp, Plus, Trash2 } from 'lucide-react'
import { useId, useState } from 'react'
import { SortableList } from '@/components/admin'
import { Button, FormField, Input } from '@/components/ui'
import {
  createSettingDraft,
  type SettingErrors,
} from '@/features/emulators/custom-field-definitions/client/admin/setting-draft'
import { SettingFields } from '@/features/emulators/custom-field-definitions/client/admin/SettingFields'
import { CUSTOM_FIELD_TYPE_LABELS } from '@/features/emulators/shared/custom-field-types'
import { type TemplateSettingDraft } from './template-draft'

const MAX_SETTINGS = 50

interface Props {
  settings: TemplateSettingDraft[]
  /** Messages by the path of the field, for example "fields.0.label". */
  errors: SettingErrors
  onChange: (update: (settings: TemplateSettingDraft[]) => TemplateSettingDraft[]) => void
}

/** The settings of a template. One is open for editing at a time. */
export function TemplateSettings(props: Props) {
  const { settings, errors, onChange } = props
  const id = useId()
  const [openKey, setOpenKey] = useState<string>()

  function getErrors(index: number): SettingErrors {
    const prefix = `fields.${index}.`
    return Object.fromEntries(
      Object.entries(errors)
        .filter(([path]) => path.startsWith(prefix))
        .map(([path, message]) => [path.slice(prefix.length), message]),
    )
  }

  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 font-medium">Settings</legend>
      {settings.length > 0 && (
        <SortableList
          id={id}
          label="Settings"
          items={settings}
          getName={(setting, index) => setting.draft.label || `setting ${index + 1}`}
          onMove={(from, to) =>
            onChange((current) => {
              const next = [...current]
              next.splice(to, 0, ...next.splice(from, 1))
              return next
            })
          }
          renderItem={(setting, index, handle) => {
            const { key, draft } = setting
            const name = draft.label || `Setting ${index + 1}`
            const settingErrors = getErrors(index)
            const hasErrors = Object.keys(settingErrors).length > 0
            const isOpen = openKey === key
            const Chevron = isOpen ? ChevronUp : ChevronDown

            return (
              <>
                <div className="flex min-h-14 items-center gap-1 pl-1.5">
                  {handle}
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenKey(isOpen ? undefined : key)}
                    className="flex min-h-14 min-w-0 flex-1 cursor-pointer items-center gap-3 py-2 pr-4 text-left disabled:cursor-not-allowed"
                  >
                    <span className="min-w-0 flex-1 font-semibold wrap-anywhere">
                      {name}
                      {hasErrors && (
                        <span className="block text-sm font-normal text-danger">
                          Something is missing or wrong here.
                        </span>
                      )}
                    </span>
                    <span className="shrink-0 text-soft">
                      {CUSTOM_FIELD_TYPE_LABELS[draft.type]}
                    </span>
                    <Chevron aria-hidden className="size-5 shrink-0 text-soft" />
                  </button>
                </div>
                {isOpen && (
                  <div className="space-y-5 px-4 pt-1 pb-5 desk:px-5">
                    <SettingFields
                      draft={draft}
                      errors={settingErrors}
                      onChange={(changes) =>
                        onChange((current) =>
                          current.map((item) =>
                            item.key === key
                              ? { ...item, draft: { ...item.draft, ...changes } }
                              : item,
                          ),
                        )
                      }
                      groupField={
                        <FormField
                          label="Group"
                          hint="An emulator without this group gets it"
                          error={settingErrors.categoryName}
                        >
                          {(field) => (
                            <Input
                              {...field}
                              value={draft.group}
                              placeholder="For example Graphics"
                              onChange={({ target }) =>
                                onChange((current) =>
                                  current.map((item) =>
                                    item.key === key
                                      ? { ...item, draft: { ...item.draft, group: target.value } }
                                      : item,
                                  ),
                                )
                              }
                            />
                          )}
                        </FormField>
                      }
                    />
                    <Button
                      variant="danger"
                      size="sm"
                      icon={Trash2}
                      onClick={() =>
                        onChange((current) => current.filter((item) => item.key !== key))
                      }
                    >
                      Remove setting
                    </Button>
                  </div>
                )}
              </>
            )
          }}
        />
      )}
      {errors.fields && (
        <p role="alert" className="mt-2 text-sm text-danger">
          {errors.fields}
        </p>
      )}
      <Button
        variant="secondary"
        size="sm"
        icon={Plus}
        className="mt-3"
        disabled={settings.length >= MAX_SETTINGS}
        onClick={() => {
          const key = crypto.randomUUID()
          onChange((current) => [
            ...current,
            { key, categoryOrder: 0, draft: createSettingDraft(undefined) },
          ])
          setOpenKey(key)
        }}
      >
        Add setting
      </Button>
    </fieldset>
  )
}
