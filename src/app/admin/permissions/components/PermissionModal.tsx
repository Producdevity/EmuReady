'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { useState, useEffect } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { z } from 'zod'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogTitle,
  Button,
  Input,
  LoadingSpinner,
  Select,
  type SelectChoice,
  TextArea,
} from '@/components/ui'
import { api } from '@/lib/api'
import toast from '@/lib/toast'
import getErrorMessage from '@/utils/getErrorMessage'
import { PermissionCategory } from '@orm'

const permissionSchema = z.object({
  key: z.string().min(1, 'Key is required').max(100, 'Key must be 100 characters or less'),
  label: z.string().min(1, 'Label is required').max(100, 'Label must be 100 characters or less'),
  description: z.string().max(255, 'Description must be 255 characters or less').optional(),
  category: z.nativeEnum(PermissionCategory),
})

const CATEGORY_OPTIONS: SelectChoice<PermissionCategory>[] = [
  { value: PermissionCategory.CONTENT, label: 'Content Management' },
  { value: PermissionCategory.MODERATION, label: 'Moderation' },
  { value: PermissionCategory.USER_MANAGEMENT, label: 'User Management' },
  { value: PermissionCategory.SYSTEM, label: 'System' },
]

type PermissionFormData = z.infer<typeof permissionSchema>

interface Props {
  isOpen: boolean
  onClose: () => void
  permission?: {
    id: string
    key: string
    label: string
    description?: string | null
    category?: PermissionCategory | null
  }
  onSuccess: () => void
}

export default function PermissionModal(props: Props) {
  const [isSubmitting, setIsSubmitting] = useState(false)
  const isEditing = Boolean(props.permission)

  const form = useForm<PermissionFormData>({
    resolver: zodResolver(permissionSchema),
    defaultValues: {
      key: '',
      label: '',
      description: '',
      category: PermissionCategory.CONTENT,
    },
  })

  // Update form values when permission prop changes
  useEffect(() => {
    if (props.permission) {
      form.reset({
        key: props.permission.key,
        label: props.permission.label,
        description: props.permission.description || '',
        category: props.permission.category ?? PermissionCategory.CONTENT,
      })
    } else {
      form.reset({
        key: '',
        label: '',
        description: '',
        category: PermissionCategory.CONTENT,
      })
    }
  }, [props.permission, form])

  const createPermissionMutation = api.permissions.create.useMutation({
    onSuccess: () => {
      toast.success('Permission created successfully')
      props.onSuccess()
      props.onClose()
      form.reset()
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, 'Failed to create permission'))
    },
    onSettled: () => {
      setIsSubmitting(false)
    },
  })

  const updatePermissionMutation = api.permissions.update.useMutation({
    onSuccess: () => {
      toast.success('Permission updated successfully')
      props.onSuccess()
      props.onClose()
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, 'Failed to update permission'))
    },
    onSettled: () => {
      setIsSubmitting(false)
    },
  })

  const handleSubmit = async (data: PermissionFormData) => {
    setIsSubmitting(true)

    if (isEditing && props.permission) {
      await updatePermissionMutation.mutateAsync({
        id: props.permission.id,
        ...data,
      })
    } else {
      await createPermissionMutation.mutateAsync(data)
    }
  }

  const handleClose = () => {
    if (!isSubmitting) {
      props.onClose()
      form.reset()
    }
  }

  return (
    <Dialog open={props.isOpen} onOpenChange={(open) => !open && handleClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{isEditing ? 'Edit Permission' : 'Create New Permission'}</DialogTitle>
        </DialogHeader>

        <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-6">
          <div className="space-y-4">
            <div>
              <label
                htmlFor="key"
                className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2"
              >
                Permission Key
              </label>
              <Input
                id="key"
                {...form.register('key')}
                aria-invalid={!!form.formState.errors.key}
                aria-describedby={form.formState.errors.key ? 'key-error' : undefined}
                placeholder="e.g., MANAGE_USERS"
                disabled={isEditing} // Keys shouldn't be editable after creation
              />
              {form.formState.errors.key && (
                <p id="key-error" className="text-red-500 text-sm mt-1">
                  {form.formState.errors.key.message}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="label"
                className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2"
              >
                Label
              </label>
              <Input
                id="label"
                {...form.register('label')}
                aria-invalid={!!form.formState.errors.label}
                aria-describedby={form.formState.errors.label ? 'label-error' : undefined}
                placeholder="e.g., Manage Users"
              />
              {form.formState.errors.label && (
                <p id="label-error" className="text-red-500 text-sm mt-1">
                  {form.formState.errors.label.message}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="description"
                className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2"
              >
                Description
              </label>
              <TextArea
                id="description"
                {...form.register('description')}
                aria-invalid={!!form.formState.errors.description}
                aria-describedby={
                  form.formState.errors.description ? 'description-error' : undefined
                }
                placeholder="Enter permission description (optional)"
                rows={3}
              />
              {form.formState.errors.description && (
                <p id="description-error" className="text-red-500 text-sm mt-1">
                  {form.formState.errors.description.message}
                </p>
              )}
            </div>

            <div>
              <Controller
                name="category"
                control={form.control}
                render={({ field }) => (
                  <Select
                    label="Category"
                    options={CATEGORY_OPTIONS}
                    value={field.value}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    aria-invalid={!!form.formState.errors.category}
                    aria-describedby={form.formState.errors.category ? 'category-error' : undefined}
                  />
                )}
              />
              {form.formState.errors.category && (
                <p id="category-error" className="text-red-500 text-sm mt-1">
                  {form.formState.errors.category.message}
                </p>
              )}
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={handleClose} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <LoadingSpinner size="sm" />
                  {isEditing ? 'Updating…' : 'Creating…'}
                </>
              ) : isEditing ? (
                'Update Permission'
              ) : (
                'Create Permission'
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
