import {
  createSettingDraft,
  readSettingDraft,
  type SettingDraft,
} from '@/features/emulators/custom-field-definitions/client/admin/setting-draft'
import { type RouterOutput } from '@/types/trpc'

export type Template = RouterOutput['customFieldTemplates']['get'][number]

export interface TemplateSettingDraft {
  key: string
  /** The place inside the group, which only the API can change. */
  categoryOrder: number
  draft: SettingDraft
}

interface TemplateDraft {
  name: string
  description: string
  settings: TemplateSettingDraft[]
}

export function createTemplateDraft(template: Template | undefined): TemplateDraft {
  return {
    name: template?.name ?? '',
    description: template?.description ?? '',
    settings: (template?.fields ?? []).map((field) => ({
      key: field.id,
      categoryOrder: field.categoryOrder,
      draft: createSettingDraft(field, field.categoryName ?? ''),
    })),
  }
}

export function readTemplateDraft(template: TemplateDraft) {
  return {
    name: template.name,
    description: template.description.trim() || null,
    fields: template.settings.map(({ draft, categoryOrder }, displayOrder) => ({
      ...readSettingDraft(draft),
      categoryName: draft.group.trim() || null,
      categoryOrder,
      displayOrder,
    })),
  }
}
