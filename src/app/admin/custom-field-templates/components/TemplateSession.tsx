'use client'

import { useState } from 'react'
import { ErrorFallback, LoadingSpinner } from '@/components/ui'
import { api } from '@/lib/api'
import { type RouterOutput } from '@/types/trpc'
import { type Props } from './CustomFieldTemplateFormModal'
import { TemplateForm } from './TemplateForm'

export type TemplateRecord = RouterOutput['customFieldTemplates']['byId']

export type Mutations = {
  createMutation: ReturnType<typeof api.customFieldTemplates.create.useMutation>
  updateMutation: ReturnType<typeof api.customFieldTemplates.update.useMutation>
}

export function TemplateSession(props: Omit<Props, 'isOpen'> & Mutations) {
  const query = api.customFieldTemplates.byId.useQuery(
    { id: props.templateIdToEdit ?? '' },
    { enabled: Boolean(props.templateIdToEdit) },
  )
  const [template, setTemplate] = useState<TemplateRecord | null>(null)
  if (
    !template &&
    !query.isFetching &&
    !query.isError &&
    query.data &&
    query.data.id === props.templateIdToEdit
  )
    setTemplate(query.data)
  if (props.templateIdToEdit && !template) {
    if (query.isError) {
      return (
        <ErrorFallback
          error={query.error}
          resetErrorBoundary={() => {
            void query.refetch()
          }}
        />
      )
    }
    return <LoadingSpinner text="Loading template..." />
  }
  return (
    <TemplateForm
      templateIdToEdit={props.templateIdToEdit}
      onClose={props.onClose}
      template={template}
      createMutation={props.createMutation}
      updateMutation={props.updateMutation}
    />
  )
}
