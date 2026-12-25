import { isDeepEqual } from 'remeda'
import { type CustomFieldConfig } from './config.schemas'

interface Item {
  id?: string
  name: string
}

export interface ConfigChanges {
  added: string[]
  changed: string[]
  deleted: string[]
}

function compare<TItem extends Item>(
  before: readonly TItem[],
  after: readonly TItem[],
  noun: string,
  getLabel: (item: TItem) => string,
): ConfigChanges {
  const kept: number[] = []
  const changes: ConfigChanges = { added: [], changed: [], deleted: [] }
  for (const item of after) {
    const byId = item.id ? before.findIndex(({ id }) => id === item.id) : -1
    const index = byId === -1 ? before.findIndex(({ name }) => name === item.name) : byId
    if (index === -1) {
      changes.added.push(getLabel(item))
      continue
    }
    kept.push(index)
    if (!isDeepEqual({ ...before[index], id: null }, { ...item, id: null })) {
      changes.changed.push(getLabel(item))
    }
  }
  if (kept.some((index, position) => position > 0 && index < kept[position - 1])) {
    changes.changed.push(`order of ${noun}`)
  }
  changes.deleted = before.filter((_, index) => !kept.includes(index)).map(getLabel)
  return changes
}

/** What saving `after` over `before` adds, changes and deletes, by label. */
export function getConfigChanges(
  before: CustomFieldConfig,
  after: CustomFieldConfig,
): ConfigChanges {
  const settings = compare(before.fields, after.fields, 'settings', (field) => field.label)
  const groups = compare(
    before.categories,
    after.categories,
    'groups',
    (group) => `group ${group.name}`,
  )
  return {
    added: [...settings.added, ...groups.added],
    changed: [...settings.changed, ...groups.changed],
    deleted: [...settings.deleted, ...groups.deleted],
  }
}
