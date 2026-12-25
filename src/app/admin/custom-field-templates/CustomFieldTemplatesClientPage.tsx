'use client'

import { CatalogPage } from '@/app/admin/components/catalog'
import { useAdminTable } from '@/hooks/admin'
import { api } from '@/lib/api'
import { roleIncludesRole } from '@/utils/permission-system'
import { formatCountLabel, pluralize } from '@/utils/text'
import { Prisma, Role } from '@orm'
import { type Template } from './components/template-draft'
import { TemplateDetails } from './components/TemplateDetails'
import { TemplateForm } from './components/TemplateForm'

const SORT_FIELDS = ['name', 'settings', 'created'] as const
const SORTS = [
  { value: 'name:asc', label: 'Name' },
  { value: 'settings:desc', label: 'Most settings' },
  { value: 'created:desc', label: 'Newest' },
]

const COMPARE: Record<(typeof SORT_FIELDS)[number], (a: Template, b: Template) => number> = {
  name: (a, b) => a.name.localeCompare(b.name),
  settings: (a, b) => a.fields.length - b.fields.length,
  created: (a, b) => a.createdAt.getTime() - b.createdAt.getTime(),
}

function matches(template: Template, search: string) {
  return [
    template.name,
    template.description ?? '',
    ...template.fields.flatMap((field) => [field.name, field.label]),
  ].some((value) => value.toLowerCase().includes(search))
}

export default function CustomFieldTemplatesClientPage() {
  const table = useAdminTable({
    sortFields: SORT_FIELDS,
    defaultSortField: 'name',
    defaultSortDirection: Prisma.SortOrder.asc,
  })
  const utils = api.useUtils()
  const viewer = api.users.me.useQuery().data
  const canChange = roleIncludesRole(viewer?.role, Role.SUPER_ADMIN)
  const query = api.customFieldTemplates.get.useQuery()
  const deleteTemplate = api.customFieldTemplates.delete.useMutation()

  // The form starts from the list, so it waits for the current one.
  const templates = query.isFetchedAfterMount ? query.data : undefined
  const search = table.search.trim().toLowerCase()
  const compare = COMPARE[table.sortField ?? 'name']
  const direction = table.sortDirection === Prisma.SortOrder.desc ? -1 : 1

  return (
    <CatalogPage
      title="Field templates"
      noun="template"
      facts={[
        { value: templates?.length, label: pluralize('template', templates?.length) },
        {
          value: templates?.reduce((sum, template) => sum + template.fields.length, 0),
          label: 'settings',
        },
      ]}
      entries={templates
        ?.filter((template) => matches(template, search))
        .sort((a, b) => compare(a, b) * direction)}
      query={query}
      table={table}
      sortFields={SORT_FIELDS}
      sorts={SORTS}
      searchLabel="Search templates or settings"
      isFiltered={search !== ''}
      renderRow={(template) => ({
        title: template.name,
        detail: template.description,
        count: formatCountLabel('setting', template.fields.length),
      })}
      isInUse={() => false}
      remove={(template) => deleteTemplate.mutateAsync({ id: template.id })}
      refresh={() => utils.customFieldTemplates.invalidate()}
      canChange={canChange}
      renderForm={(control) =>
        canChange ? (
          <TemplateForm key={control.entry?.id ?? 'new'} control={control} />
        ) : (
          control.entry && <TemplateDetails template={control.entry} />
        )
      }
    />
  )
}
