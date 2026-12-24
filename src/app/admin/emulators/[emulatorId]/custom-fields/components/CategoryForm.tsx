'use client'

import { useRef, useEffect, useState } from 'react'
import { Input, Button } from '@/components/ui'
import { api } from '@/lib/api'
import toast from '@/lib/toast'
import getErrorMessage from '@/utils/getErrorMessage'
import { type Props as CategoryFormModalProps } from './CategoryFormModal'

type Props = Omit<CategoryFormModalProps, 'isOpen'> & {
  createMutation: ReturnType<typeof api.customFieldCategories.create.useMutation>
  updateMutation: ReturnType<typeof api.customFieldCategories.update.useMutation>
}

export function CategoryForm(props: Props) {
  const active = useRef(false)
  useEffect(() => {
    active.current = true
    return () => {
      active.current = false
    }
  }, [])
  const [name, setName] = useState(props.categoryToEdit?.name || '')
  const [error, setError] = useState<string | null>(null)

  const utils = api.useUtils()

  async function handleSubmit() {
    if (props.createMutation.isPending || props.updateMutation.isPending) return
    if (!name.trim()) {
      setError('Category name is required')
      return
    }

    try {
      if (props.categoryToEdit) {
        await props.updateMutation.mutateAsync({
          id: props.categoryToEdit.id,
          name: name.trim(),
        })
      } else {
        await props.createMutation.mutateAsync({
          emulatorId: props.emulatorId,
          name: name.trim(),
        })
      }
      utils.customFieldCategories.getByEmulator
        .invalidate({ emulatorId: props.emulatorId })
        .catch(console.error)
      toast.success(
        props.categoryToEdit ? 'Category updated successfully!' : 'Category created successfully!',
      )
      props.onSuccess()
      if (active.current) props.onClose()
    } catch (error) {
      if (active.current) setError(getErrorMessage(error))
    }
  }

  const isLoading = props.createMutation.isPending || props.updateMutation.isPending

  return (
    <div className="space-y-4">
      <div>
        <label
          htmlFor="category-name"
          className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2"
        >
          Category Name
        </label>
        <Input
          id="category-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g., Graphics, Audio, Performance"
          aria-invalid={Boolean(error)}
          aria-describedby={error ? 'category-name-error' : undefined}
          disabled={isLoading}
        />
        {error && (
          <p id="category-name-error" className="text-red-500 text-xs mt-1">
            {error}
          </p>
        )}
      </div>

      <div className="flex justify-end gap-3 pt-4">
        <Button variant="secondary" onClick={props.onClose} disabled={isLoading}>
          Cancel
        </Button>
        <Button onClick={handleSubmit} disabled={isLoading} isLoading={isLoading}>
          {props.categoryToEdit ? 'Update' : 'Create'}
        </Button>
      </div>
    </div>
  )
}
