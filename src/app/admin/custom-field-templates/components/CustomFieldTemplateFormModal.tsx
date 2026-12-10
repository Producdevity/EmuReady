'use client'

import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { Plus, Trash2, GripVertical } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { toSnakeCase } from 'remeda'
import { type z } from 'zod'
import {
  Button,
  Checkbox,
  ErrorFallback,
  Input,
  LoadingSpinner,
  Modal,
  Select,
  type SelectChoice,
  TextArea,
} from '@/components/ui'
import { type TemplateFieldSchema } from '@/features/emulators/custom-field-templates/shared/template.schemas'
import {
  normalizeRangeDefault,
  supportsPlaceholder,
} from '@/features/emulators/shared/custom-field-attributes.schemas'
import { api } from '@/lib/api'
import toast from '@/lib/toast'
import { FilterValueSchema, type FilterValue } from '@/schemas/common'
import { type RouterOutput } from '@/types/trpc'
import getErrorMessage from '@/utils/getErrorMessage'
import { CustomFieldType } from '@orm'

type TemplateField = z.output<typeof TemplateFieldSchema> & {
  userEditedName?: boolean
  userEditedLabel?: boolean
}

interface Props {
  templateIdToEdit?: string | null
  isOpen: boolean
  onClose: () => void
}

const FIELD_TYPES: SelectChoice<CustomFieldType>[] = [
  { value: CustomFieldType.TEXT, label: 'Text' },
  { value: CustomFieldType.TEXTAREA, label: 'Long Text' },
  { value: CustomFieldType.URL, label: 'URL' },
  { value: CustomFieldType.BOOLEAN, label: 'Yes/No' },
  { value: CustomFieldType.SELECT, label: 'Dropdown' },
  { value: CustomFieldType.RANGE, label: 'Range (Slider)' },
]

type BooleanDefault = '' | 'true' | 'false'

const BOOLEAN_DEFAULT_OPTIONS: SelectChoice<BooleanDefault>[] = [
  { value: '', label: 'No default' },
  { value: 'true', label: 'Yes' },
  { value: 'false', label: 'No' },
]

function toBooleanDefault(value: TemplateField['defaultValue']): BooleanDefault {
  if (value === true) return 'true'
  if (value === false) return 'false'
  return ''
}

type DecimalPlaces = '0' | '1' | '2' | '3' | '4' | '5'

const DECIMAL_OPTIONS: SelectChoice<DecimalPlaces>[] = [
  { value: '0', label: '0 (integers)' },
  { value: '1', label: '1 decimal place' },
  { value: '2', label: '2 decimal places' },
  { value: '3', label: '3 decimal places' },
  { value: '4', label: '4 decimal places' },
  { value: '5', label: '5 decimal places' },
]

function toDecimalPlaces(decimals: number | null | undefined): DecimalPlaces {
  return DECIMAL_OPTIONS.find((option) => option.value === String(decimals ?? 0))?.value ?? '0'
}

interface SortableTemplateOptionItemProps {
  option: FilterValue
  fieldIndex: number
  optionIndex: number
  errors: { [key: string]: string }
  onUpdate: (
    fieldIndex: number,
    optionIndex: number,
    updates: Partial<{ value: string; label: string }>,
  ) => void
  onRemove: (fieldIndex: number, optionIndex: number) => void
}

function SortableTemplateOptionItem({
  option,
  fieldIndex,
  optionIndex,
  errors,
  onUpdate,
  onRemove,
}: SortableTemplateOptionItemProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: `field-${fieldIndex}-option-${optionIndex}`,
  })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  }

  return (
    <div ref={setNodeRef} style={style} className="flex gap-2">
      <button
        type="button"
        className="flex items-center justify-center w-8 cursor-grab active:cursor-grabbing text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
        {...attributes}
        {...listeners}
      >
        <GripVertical className="h-5 w-5" />
      </button>
      <div className="flex-1">
        <Input
          type="text"
          value={option.value}
          onChange={(ev) => {
            if (!option.label) {
              onUpdate(fieldIndex, optionIndex, {
                label: ev.target.value,
              })
            }
            onUpdate(fieldIndex, optionIndex, {
              value: ev.target.value,
            })
          }}
          aria-label="Option value"
          placeholder="Value"
          maxLength={50}
          aria-invalid={!!errors[`field-${fieldIndex}-option-${optionIndex}-value`]}
          aria-describedby={
            errors[`field-${fieldIndex}-option-${optionIndex}-value`]
              ? `field-${fieldIndex}-option-${optionIndex}-value-error`
              : undefined
          }
        />
        {errors[`field-${fieldIndex}-option-${optionIndex}-value`] && (
          <p
            id={`field-${fieldIndex}-option-${optionIndex}-value-error`}
            className="text-red-500 text-xs mt-1"
          >
            {errors[`field-${fieldIndex}-option-${optionIndex}-value`]}
          </p>
        )}
      </div>
      <div className="flex-1">
        <Input
          type="text"
          value={option.label}
          onChange={(ev) => {
            if (!option.value) {
              onUpdate(fieldIndex, optionIndex, {
                value: ev.target.value,
              })
            }
            onUpdate(fieldIndex, optionIndex, {
              label: ev.target.value,
            })
          }}
          aria-label="Option label"
          placeholder="Label"
          maxLength={100}
          aria-invalid={!!errors[`field-${fieldIndex}-option-${optionIndex}-label`]}
          aria-describedby={
            errors[`field-${fieldIndex}-option-${optionIndex}-label`]
              ? `field-${fieldIndex}-option-${optionIndex}-label-error`
              : undefined
          }
        />
        {errors[`field-${fieldIndex}-option-${optionIndex}-label`] && (
          <p
            id={`field-${fieldIndex}-option-${optionIndex}-label-error`}
            className="text-red-500 text-xs mt-1"
          >
            {errors[`field-${fieldIndex}-option-${optionIndex}-label`]}
          </p>
        )}
      </div>
      <Button
        type="button"
        variant="destructive"
        size="sm"
        aria-label="Remove option"
        onClick={() => onRemove(fieldIndex, optionIndex)}
      >
        <Trash2 className="h-3 w-3" />
      </Button>
    </div>
  )
}

type TemplateRecord = RouterOutput['customFieldTemplates']['byId']
type Mutations = {
  createMutation: ReturnType<typeof api.customFieldTemplates.create.useMutation>
  updateMutation: ReturnType<typeof api.customFieldTemplates.update.useMutation>
}
type FormProps = Omit<Props, 'isOpen'> & Mutations & { template: TemplateRecord | null }

function initialFields(template: TemplateRecord | null): TemplateField[] {
  return (
    template?.fields.map((field) => {
      const options = FilterValueSchema.array().safeParse(field.options)
      const value = field.defaultValue
      const defaultValue =
        typeof value === 'string' || typeof value === 'boolean' || typeof value === 'number'
          ? value
          : null
      return {
        name: field.name,
        label: field.label,
        type: field.type,
        categoryName: field.categoryName ?? '',
        categoryOrder: field.categoryOrder,
        options: options.success ? options.data : [],
        defaultValue:
          field.type === CustomFieldType.RANGE ? normalizeRangeDefault(defaultValue) : defaultValue,
        placeholder: field.placeholder ?? '',
        isRequired: field.isRequired,
        displayOrder: field.displayOrder,
        rangeMin: field.rangeMin,
        rangeMax: field.rangeMax,
        rangeUnit: field.rangeUnit,
        rangeDecimals: field.rangeDecimals,
      }
    }) ?? []
  )
}

function CustomFieldTemplateFormModal(props: Props) {
  const createMutation = api.customFieldTemplates.create.useMutation()
  const updateMutation = api.customFieldTemplates.update.useMutation()
  const isPending = createMutation.isPending || updateMutation.isPending
  function closeModal() {
    if (!isPending) props.onClose()
  }
  return (
    <Modal
      isOpen={props.isOpen}
      onClose={closeModal}
      hideCloseButton={isPending}
      title={props.templateIdToEdit ? 'Edit Template' : 'Create Template'}
      closeOnBackdropClick={false}
      closeOnEscape={false}
      size="3xl"
    >
      {props.isOpen && (
        <TemplateSession
          key={props.templateIdToEdit ?? 'new'}
          templateIdToEdit={props.templateIdToEdit}
          onClose={closeModal}
          createMutation={createMutation}
          updateMutation={updateMutation}
        />
      )}
    </Modal>
  )
}

function TemplateSession(props: Omit<Props, 'isOpen'> & Mutations) {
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

function TemplateForm(props: FormProps) {
  const { createMutation, updateMutation } = props
  const active = useRef(false)
  useEffect(() => {
    active.current = true
    return () => {
      active.current = false
    }
  }, [])
  const [templateName, setTemplateName] = useState(props.template?.name ?? '')
  const [templateDescription, setTemplateDescription] = useState(props.template?.description ?? '')
  const [fields, setFields] = useState<TemplateField[]>(() => initialFields(props.template))
  const [errors, setErrors] = useState<{ [key: string]: string }>({})
  const isSubmitting = createMutation.isPending || updateMutation.isPending

  const utils = api.useUtils()

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  )

  function handleSaved() {
    utils.customFieldTemplates.get.invalidate().catch(console.error)
    if (props.templateIdToEdit) {
      utils.customFieldTemplates.byId
        .invalidate({ id: props.templateIdToEdit })
        .catch(console.error)
    }
    toast.success(
      props.templateIdToEdit ? 'Template updated successfully!' : 'Template created successfully!',
    )
    if (active.current) props.onClose()
  }

  function validateForm() {
    const newErrors: { [key: string]: string } = {}

    if (!templateName.trim()) {
      newErrors.templateName = 'Template name is required'
    } else if (templateName.length > 100) {
      newErrors.templateName = 'Template name must be 100 characters or less'
    }

    if (templateDescription.length > 500) {
      newErrors.templateDescription = 'Description must be 500 characters or less'
    }

    if (fields.length === 0) {
      newErrors.fields = 'At least one field is required'
    } else if (fields.length > 50) {
      newErrors.fields = 'Maximum 50 fields allowed per template'
    }

    const fieldNames = new Set<string>()
    fields.forEach((field, index) => {
      if (!field.name.trim()) {
        newErrors[`field-${index}-name`] = 'Field name is required'
      } else if (field.name.length > 50) {
        newErrors[`field-${index}-name`] = 'Field name must be 50 characters or less'
      } else if (!/^[a-z0-9_]+$/.test(field.name)) {
        newErrors[`field-${index}-name`] =
          'Field name must be lowercase alphanumeric with underscores only'
      } else if (fieldNames.has(field.name)) {
        newErrors[`field-${index}-name`] = 'Field names must be unique'
      } else {
        fieldNames.add(field.name)
      }

      if (!field.label.trim()) {
        newErrors[`field-${index}-label`] = 'Field label is required'
      } else if (field.label.length > 100) {
        newErrors[`field-${index}-label`] = 'Field label must be 100 characters or less'
      }

      // Validate placeholder for text fields
      if (
        (field.type === CustomFieldType.TEXT ||
          field.type === CustomFieldType.TEXTAREA ||
          field.type === CustomFieldType.URL) &&
        field.placeholder &&
        field.placeholder.length > 200
      ) {
        newErrors[`field-${index}-placeholder`] = 'Placeholder must be 200 characters or less'
      }

      // Validate range fields
      if (field.type === CustomFieldType.RANGE) {
        const min = field.rangeMin ?? 0
        const max = field.rangeMax ?? 100

        if (field.rangeMin === null || field.rangeMax === null || min >= max) {
          newErrors[`field-${index}-rangeMin`] = 'Minimum value must be less than maximum value'
          newErrors[`field-${index}-rangeMax`] = 'Maximum value must be greater than minimum value'
        }

        if (
          field.defaultValue !== null &&
          (typeof field.defaultValue !== 'number' ||
            !Number.isFinite(field.defaultValue) ||
            field.defaultValue < min ||
            field.defaultValue > max)
        ) {
          newErrors[`field-${index}-defaultValue`] =
            'Default value must be a number within the range'
        }

        if (field.rangeUnit && field.rangeUnit.length > 10) {
          newErrors[`field-${index}-rangeUnit`] = 'Unit must be 10 characters or less'
        }

        if (field.rangeDecimals !== null && (field.rangeDecimals < 0 || field.rangeDecimals > 5)) {
          newErrors[`field-${index}-rangeDecimals`] = 'Decimal places must be between 0 and 5'
        }
      }

      if (field.type === CustomFieldType.SELECT) {
        if (field.options.length === 0) {
          newErrors[`field-${index}-options`] = 'Dropdown fields must have at least one option'
        } else if (field.options.length > 50) {
          newErrors[`field-${index}-options`] = 'Maximum 50 options allowed'
        } else {
          field.options.forEach((option, optionIndex) => {
            if (!option.value.trim()) {
              newErrors[`field-${index}-option-${optionIndex}-value`] = 'Option value is required'
            } else if (option.value.length > 50) {
              newErrors[`field-${index}-option-${optionIndex}-value`] =
                'Option value must be 50 characters or less'
            }
            if (!option.label.trim()) {
              newErrors[`field-${index}-option-${optionIndex}-label`] = 'Option label is required'
            } else if (option.label.length > 100) {
              newErrors[`field-${index}-option-${optionIndex}-label`] =
                'Option label must be 100 characters or less'
            }
          })
        }
      }
    })

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  async function handleSubmit(ev: FormEvent) {
    ev.preventDefault()

    if (!validateForm() || isSubmitting) return

    setErrors({})

    const templateData = {
      name: templateName.trim(),
      description: templateDescription.trim() || null,
      fields: fields.map((field, index) => ({
        name: field.name.trim().toLowerCase(),
        label: field.label.trim(),
        type: field.type,
        categoryName: field.categoryName?.trim() || undefined,
        categoryOrder: field.categoryOrder,
        options:
          field.type === CustomFieldType.SELECT
            ? field.options.filter((opt) => opt.value.trim() && opt.label.trim())
            : undefined,
        defaultValue: field.defaultValue,
        placeholder: supportsPlaceholder(field.type) ? field.placeholder || undefined : undefined,
        isRequired: field.isRequired,
        displayOrder: index,
        // Range-specific fields
        rangeMin: field.type === CustomFieldType.RANGE ? field.rangeMin : undefined,
        rangeMax: field.type === CustomFieldType.RANGE ? field.rangeMax : undefined,
        rangeUnit: field.type === CustomFieldType.RANGE ? field.rangeUnit : undefined,
        rangeDecimals: field.type === CustomFieldType.RANGE ? field.rangeDecimals : undefined,
      })),
    }

    try {
      if (props.templateIdToEdit) {
        await updateMutation.mutateAsync({
          id: props.templateIdToEdit,
          ...templateData,
        })
      } else {
        await createMutation.mutateAsync(templateData)
      }
      handleSaved()
    } catch (error) {
      if (active.current) setErrors({ general: getErrorMessage(error) })
    }
  }

  function addField() {
    if (fields.length >= 50) {
      return setErrors({ fields: 'Maximum 50 fields allowed per template' })
    }

    setFields([
      ...fields,
      {
        name: '',
        label: '',
        type: CustomFieldType.TEXT,
        categoryName: '',
        categoryOrder: 0,
        options: [],
        defaultValue: null,
        placeholder: '',
        isRequired: false,
        displayOrder: fields.length,
        rangeMin: 0,
        rangeMax: 100,
        rangeUnit: '',
        rangeDecimals: 0,
        userEditedName: false,
        userEditedLabel: false,
      },
    ])
  }

  function removeField(index: number) {
    setFields(fields.filter((_, i) => i !== index))
    const newErrors = { ...errors }
    Object.keys(newErrors).forEach((key) => {
      if (key.startsWith(`field-${index}-`)) {
        delete newErrors[key]
      }
    })
    setErrors(newErrors)
  }

  function updateField(index: number, updates: Partial<TemplateField>) {
    setFields((currentFields) =>
      currentFields.map((field, i) => {
        if (i !== index) return field
        const updated = {
          ...field,
          ...updates,
          options:
            updates.type === CustomFieldType.SELECT
              ? (updates.options ?? field.options)
              : updates.type
                ? []
                : (updates.options ?? field.options),
        }
        if (
          updated.type === CustomFieldType.SELECT &&
          !updated.options.some((option) => option.value === updated.defaultValue)
        )
          updated.defaultValue = null
        return updated
      }),
    )

    if (updates.type && updates.type !== CustomFieldType.SELECT) {
      const newErrors = { ...errors }
      Object.keys(newErrors).forEach((key) => {
        if (key.startsWith(`field-${index}-option`)) {
          delete newErrors[key]
        }
      })
      setErrors(newErrors)
    }
  }

  function addOptionToField(fieldIndex: number) {
    const field = fields[fieldIndex]
    if (field && field.options.length < 50) {
      updateField(fieldIndex, {
        options: [...field.options, { value: '', label: '' }],
      })
    }
  }

  function removeOptionFromField(fieldIndex: number, optionIndex: number) {
    const field = fields[fieldIndex]
    if (field) {
      updateField(fieldIndex, {
        options: field.options.filter((_, i) => i !== optionIndex),
      })

      const newErrors = { ...errors }
      Object.keys(newErrors).forEach((key) => {
        if (key.startsWith(`field-${fieldIndex}-option-${optionIndex}-`)) {
          delete newErrors[key]
        }
      })
      setErrors(newErrors)
    }
  }

  function updateFieldOption(
    fieldIndex: number,
    optionIndex: number,
    updates: Partial<{ value: string; label: string }>,
  ) {
    const field = fields[fieldIndex]
    if (field) {
      updateField(fieldIndex, {
        options: field.options.map((option, i) =>
          i === optionIndex ? { ...option, ...updates } : option,
        ),
      })
    }
  }

  function reorderFieldOptions(fieldIndex: number, newOptions: FilterValue[]) {
    updateField(fieldIndex, { options: newOptions })
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {errors.general && (
        <div className="text-red-600 text-sm bg-red-50 dark:bg-red-900/20 p-3 rounded" role="alert">
          {errors.general}
        </div>
      )}

      <div>
        <label htmlFor="templateName" className="block text-sm font-medium mb-2">
          Template Name <span className="text-red-500">*</span>
        </label>
        <Input
          id="templateName"
          type="text"
          value={templateName}
          onChange={(ev) => setTemplateName(ev.target.value)}
          placeholder="e.g., X86 Emulator Fields"
          maxLength={100}
          aria-invalid={!!errors.templateName}
          aria-describedby={errors.templateName ? 'templateName-error' : undefined}
        />
        {errors.templateName && (
          <p id="templateName-error" className="text-red-500 text-xs mt-1" role="alert">
            {errors.templateName}
          </p>
        )}
      </div>

      <div>
        <label htmlFor="templateDescription" className="block text-sm font-medium mb-2">
          Description (Optional)
        </label>
        <TextArea
          id="templateDescription"
          value={templateDescription}
          onChange={(ev) => setTemplateDescription(ev.target.value)}
          placeholder="Describe what this template is for…"
          rows={3}
          maxLength={500}
          aria-invalid={!!errors.templateDescription}
          aria-describedby={errors.templateDescription ? 'templateDescription-error' : undefined}
        />
        {errors.templateDescription && (
          <p id="templateDescription-error" className="text-red-500 text-xs mt-1" role="alert">
            {errors.templateDescription}
          </p>
        )}
      </div>

      <div>
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-lg font-medium">
            Template Fields <span className="text-red-500">*</span>
          </h3>
          <Button variant="ghost" icon={Plus} onClick={addField} disabled={fields.length >= 50}>
            Add Field
          </Button>
        </div>

        {errors.fields && (
          <div className="text-red-600 text-sm mb-4" role="alert">
            {errors.fields}
          </div>
        )}

        <div className="space-y-6">
          {fields.map((field, fieldIndex) => (
            <div key={fieldIndex} className="border p-4 rounded-lg bg-gray-50 dark:bg-gray-800">
              <div className="flex justify-between items-start mb-4">
                <div className="flex items-center">
                  <GripVertical className="h-5 w-5 text-gray-400 mr-2" />
                  <span className="font-medium">Field {fieldIndex + 1}</span>
                </div>
                <Button
                  variant="destructive"
                  size="sm"
                  icon={Trash2}
                  onClick={() => removeField(fieldIndex)}
                />
              </div>

              <div className="grid grid-cols-2 gap-4 mb-4">
                <div>
                  <label
                    htmlFor={`field-${fieldIndex}-name`}
                    className="block text-sm font-medium mb-2"
                  >
                    Field Name <span className="text-red-500">*</span>
                  </label>
                  <Input
                    id={`field-${fieldIndex}-name`}
                    type="text"
                    value={field.name}
                    onChange={(ev) => {
                      const newName = ev.target.value
                      // Auto-generate label if user hasn't manually edited it
                      if (!field.userEditedLabel && newName) {
                        const words = newName
                          .split('_')
                          .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
                        updateField(fieldIndex, {
                          name: newName,
                          label: words.join(' '),
                          userEditedName: true, // Mark name as user-edited
                        })
                      } else {
                        updateField(fieldIndex, {
                          name: newName,
                          userEditedName: true, // Mark name as user-edited
                        })
                      }
                    }}
                    placeholder="e.g., driver_version"
                    maxLength={50}
                    aria-invalid={!!errors[`field-${fieldIndex}-name`]}
                    aria-describedby={
                      errors[`field-${fieldIndex}-name`]
                        ? `field-${fieldIndex}-name-error`
                        : undefined
                    }
                  />
                  {errors[`field-${fieldIndex}-name`] && (
                    <p id={`field-${fieldIndex}-name-error`} className="text-red-500 text-xs mt-1">
                      {errors[`field-${fieldIndex}-name`]}
                    </p>
                  )}
                </div>
                <div>
                  <label
                    htmlFor={`field-${fieldIndex}-label`}
                    className="block text-sm font-medium mb-2"
                  >
                    Display Label <span className="text-red-500">*</span>
                  </label>
                  <Input
                    id={`field-${fieldIndex}-label`}
                    type="text"
                    value={field.label}
                    onChange={(ev) => {
                      const newLabel = ev.target.value
                      // Auto-generate name only if user hasn't manually edited it
                      if (!field.userEditedName && newLabel) {
                        updateField(fieldIndex, {
                          label: newLabel,
                          name: toSnakeCase(newLabel),
                          userEditedLabel: true, // Mark label as user-edited
                        })
                      } else {
                        updateField(fieldIndex, {
                          label: newLabel,
                          userEditedLabel: true, // Mark label as user-edited
                        })
                      }
                    }}
                    placeholder="e.g., Driver Version"
                    maxLength={100}
                    aria-invalid={!!errors[`field-${fieldIndex}-label`]}
                    aria-describedby={
                      errors[`field-${fieldIndex}-label`]
                        ? `field-${fieldIndex}-label-error`
                        : undefined
                    }
                  />
                  {errors[`field-${fieldIndex}-label`] && (
                    <p id={`field-${fieldIndex}-label-error`} className="text-red-500 text-xs mt-1">
                      {errors[`field-${fieldIndex}-label`]}
                    </p>
                  )}
                </div>
              </div>

              <div className="mb-4">
                <label
                  htmlFor={`field-${fieldIndex}-category`}
                  className="block text-sm font-medium mb-2"
                >
                  Category (Optional)
                </label>
                <Input
                  id={`field-${fieldIndex}-category`}
                  type="text"
                  value={field.categoryName || ''}
                  onChange={(ev) => updateField(fieldIndex, { categoryName: ev.target.value })}
                  placeholder="e.g., Graphics, Performance, Audio"
                  maxLength={100}
                />
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                  Suggest a category name to organize this field
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4 mb-4">
                <Select
                  label="Field Type"
                  options={FIELD_TYPES}
                  value={field.type}
                  onChange={(type) =>
                    updateField(fieldIndex, {
                      type,
                      defaultValue: null,
                      placeholder: '',
                    })
                  }
                />
                <div className="flex items-center pt-8">
                  <Checkbox
                    label="Required field"
                    checked={field.isRequired}
                    onChange={(ev) =>
                      updateField(fieldIndex, {
                        isRequired: ev.target.checked,
                      })
                    }
                  />
                </div>
              </div>

              {/* Placeholder for TEXT, TEXTAREA, and URL fields */}
              {(field.type === CustomFieldType.TEXT ||
                field.type === CustomFieldType.TEXTAREA ||
                field.type === CustomFieldType.URL) && (
                <div className="mb-4">
                  <label
                    htmlFor={`field-${fieldIndex}-placeholder`}
                    className="block text-sm font-medium mb-2"
                  >
                    Placeholder Text (Optional)
                  </label>
                  <Input
                    id={`field-${fieldIndex}-placeholder`}
                    type="text"
                    value={field.placeholder || ''}
                    onChange={(ev) =>
                      updateField(fieldIndex, {
                        placeholder: ev.target.value,
                      })
                    }
                    placeholder={`e.g., Enter ${field.label.toLowerCase()}...`}
                    maxLength={200}
                    aria-invalid={!!errors[`field-${fieldIndex}-placeholder`]}
                    aria-describedby={
                      errors[`field-${fieldIndex}-placeholder`]
                        ? `field-${fieldIndex}-placeholder-error`
                        : undefined
                    }
                  />
                  {errors[`field-${fieldIndex}-placeholder`] && (
                    <p
                      id={`field-${fieldIndex}-placeholder-error`}
                      className="text-red-500 text-xs mt-1"
                    >
                      {errors[`field-${fieldIndex}-placeholder`]}
                    </p>
                  )}
                </div>
              )}

              {/* Default Value Section */}
              {(field.type === CustomFieldType.TEXT ||
                field.type === CustomFieldType.BOOLEAN ||
                field.type === CustomFieldType.SELECT) && (
                <div className="mb-4">
                  {field.type === CustomFieldType.TEXT ? (
                    <>
                      <label
                        htmlFor={`field-${fieldIndex}-default`}
                        className="block text-sm font-medium mb-2"
                      >
                        Default Value (Optional)
                      </label>
                      <Input
                        id={`field-${fieldIndex}-default`}
                        type="text"
                        value={field.defaultValue === null ? '' : String(field.defaultValue)}
                        onChange={(ev) =>
                          updateField(fieldIndex, {
                            defaultValue: ev.target.value === '' ? null : ev.target.value,
                          })
                        }
                        placeholder={`e.g., Default ${field.label.toLowerCase()}`}
                        maxLength={500}
                      />
                    </>
                  ) : field.type === CustomFieldType.BOOLEAN ? (
                    <Select
                      label="Default Value (Optional)"
                      options={BOOLEAN_DEFAULT_OPTIONS}
                      value={toBooleanDefault(field.defaultValue)}
                      onChange={(value) =>
                        updateField(fieldIndex, {
                          defaultValue: value === '' ? null : value === 'true',
                        })
                      }
                    />
                  ) : field.type === CustomFieldType.SELECT && field.options.length > 0 ? (
                    <Select
                      label="Default Value (Optional)"
                      options={[
                        { value: '', label: 'No default' },
                        ...field.options.filter((opt) => opt.value.trim() && opt.label.trim()),
                      ]}
                      value={field.defaultValue === null ? '' : String(field.defaultValue)}
                      onChange={(value) =>
                        updateField(fieldIndex, {
                          defaultValue: value === '' ? null : value,
                        })
                      }
                    />
                  ) : field.type === CustomFieldType.SELECT ? (
                    <p className="text-sm text-gray-500 italic">
                      Add options first to set a default value
                    </p>
                  ) : null}
                </div>
              )}

              {/* Enhanced Range Configuration */}
              {field.type === CustomFieldType.RANGE && (
                <div className="space-y-4 p-4 border rounded-md dark:border-gray-700 bg-gray-50 dark:bg-gray-700">
                  <h3 className="text-md font-medium text-gray-700 dark:text-gray-300">
                    Range Configuration
                  </h3>
                  <div>
                    <label
                      htmlFor={`field-${fieldIndex}-range-default`}
                      className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2"
                    >
                      Default Value (Optional)
                    </label>
                    <Input
                      id={`field-${fieldIndex}-range-default`}
                      type="number"
                      step="any"
                      aria-label={`${field.label} default value`}
                      aria-invalid={!!errors[`field-${fieldIndex}-defaultValue`]}
                      aria-describedby={
                        errors[`field-${fieldIndex}-defaultValue`]
                          ? `field-${fieldIndex}-range-default-error`
                          : undefined
                      }
                      value={field.defaultValue === null ? '' : String(field.defaultValue)}
                      onChange={(ev) =>
                        updateField(fieldIndex, {
                          defaultValue: ev.target.value === '' ? null : Number(ev.target.value),
                        })
                      }
                    />
                    {errors[`field-${fieldIndex}-defaultValue`] && (
                      <p
                        id={`field-${fieldIndex}-range-default-error`}
                        className="text-red-500 text-xs mt-1"
                        role="alert"
                      >
                        {errors[`field-${fieldIndex}-defaultValue`]}
                      </p>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor={`field-${fieldIndex}-range-min`}
                        className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2"
                      >
                        Minimum Value <span className="text-red-500">*</span>
                      </label>
                      <Input
                        id={`field-${fieldIndex}-range-min`}
                        type="number"
                        step="any"
                        value={field.rangeMin ?? ''}
                        onChange={(ev) =>
                          updateField(fieldIndex, {
                            rangeMin: ev.target.value ? Number(ev.target.value) : null,
                          })
                        }
                        placeholder="0"
                        aria-invalid={!!errors[`field-${fieldIndex}-rangeMin`]}
                        aria-describedby={
                          errors[`field-${fieldIndex}-rangeMin`]
                            ? `field-${fieldIndex}-rangeMin-error`
                            : undefined
                        }
                      />
                      {errors[`field-${fieldIndex}-rangeMin`] && (
                        <p
                          id={`field-${fieldIndex}-rangeMin-error`}
                          className="text-red-500 text-xs mt-1"
                        >
                          {errors[`field-${fieldIndex}-rangeMin`]}
                        </p>
                      )}
                    </div>
                    <div>
                      <label
                        htmlFor={`field-${fieldIndex}-range-max`}
                        className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2"
                      >
                        Maximum Value <span className="text-red-500">*</span>
                      </label>
                      <Input
                        id={`field-${fieldIndex}-range-max`}
                        type="number"
                        step="any"
                        value={field.rangeMax ?? ''}
                        onChange={(ev) =>
                          updateField(fieldIndex, {
                            rangeMax: ev.target.value ? Number(ev.target.value) : null,
                          })
                        }
                        placeholder="100"
                        aria-invalid={!!errors[`field-${fieldIndex}-rangeMax`]}
                        aria-describedby={
                          errors[`field-${fieldIndex}-rangeMax`]
                            ? `field-${fieldIndex}-rangeMax-error`
                            : undefined
                        }
                      />
                      {errors[`field-${fieldIndex}-rangeMax`] && (
                        <p
                          id={`field-${fieldIndex}-rangeMax-error`}
                          className="text-red-500 text-xs mt-1"
                        >
                          {errors[`field-${fieldIndex}-rangeMax`]}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor={`field-${fieldIndex}-range-unit`}
                        className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2"
                      >
                        Unit (Optional)
                      </label>
                      <Input
                        id={`field-${fieldIndex}-range-unit`}
                        type="text"
                        value={field.rangeUnit || ''}
                        onChange={(ev) =>
                          updateField(fieldIndex, {
                            rangeUnit: ev.target.value,
                          })
                        }
                        placeholder="e.g., %, GB, MB"
                        maxLength={10}
                        aria-invalid={!!errors[`field-${fieldIndex}-rangeUnit`]}
                        aria-describedby={
                          errors[`field-${fieldIndex}-rangeUnit`]
                            ? `field-${fieldIndex}-rangeUnit-error`
                            : undefined
                        }
                      />
                      {errors[`field-${fieldIndex}-rangeUnit`] && (
                        <p
                          id={`field-${fieldIndex}-rangeUnit-error`}
                          className="text-red-500 text-xs mt-1"
                        >
                          {errors[`field-${fieldIndex}-rangeUnit`]}
                        </p>
                      )}
                    </div>
                    <div>
                      <Select
                        label="Decimal Places"
                        options={DECIMAL_OPTIONS}
                        value={toDecimalPlaces(field.rangeDecimals)}
                        onChange={(value) =>
                          updateField(fieldIndex, { rangeDecimals: Number(value) })
                        }
                        aria-invalid={!!errors[`field-${fieldIndex}-rangeDecimals`]}
                        aria-describedby={
                          errors[`field-${fieldIndex}-rangeDecimals`]
                            ? `field-${fieldIndex}-rangeDecimals-error`
                            : undefined
                        }
                      />
                      {errors[`field-${fieldIndex}-rangeDecimals`] && (
                        <p
                          id={`field-${fieldIndex}-rangeDecimals-error`}
                          className="text-red-500 text-xs mt-1"
                        >
                          {errors[`field-${fieldIndex}-rangeDecimals`]}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Range Preview */}
                  <div className="mt-4 p-3 bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-600">
                    <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      Preview
                    </h4>
                    <div className="flex items-center justify-between text-sm text-gray-600 dark:text-gray-400">
                      <span>
                        Min: {field.rangeMin ?? 0}
                        {field.rangeUnit}
                      </span>
                      <span>
                        Range: {field.rangeMin ?? 0} - {field.rangeMax ?? 100}
                        {field.rangeUnit}
                      </span>
                      <span>
                        Max: {field.rangeMax ?? 100}
                        {field.rangeUnit}
                      </span>
                    </div>
                    <div className="mt-2 text-xs text-gray-500 dark:text-gray-500">
                      Step:{' '}
                      {field.rangeDecimals && field.rangeDecimals > 0
                        ? Math.pow(10, -field.rangeDecimals).toFixed(field.rangeDecimals)
                        : '1'}
                    </div>
                  </div>
                </div>
              )}

              {field.type === CustomFieldType.SELECT && (
                <div>
                  <div className="flex justify-between items-center mb-2">
                    <span className="block text-sm font-medium">
                      Options <span className="text-red-500">*</span>
                    </span>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => addOptionToField(fieldIndex)}
                      disabled={field.options.length >= 50}
                    >
                      <Plus className="h-3 w-3 mr-1" />
                      Add Option
                    </Button>
                  </div>

                  {errors[`field-${fieldIndex}-options`] && (
                    <div className="text-red-600 text-sm mb-2">
                      {errors[`field-${fieldIndex}-options`]}
                    </div>
                  )}

                  <DndContext
                    sensors={sensors}
                    collisionDetection={closestCenter}
                    onDragEnd={(event: DragEndEvent) => {
                      const { active, over } = event

                      if (over && active.id !== over.id) {
                        const oldIndex = parseInt(
                          String(active.id).replace(`field-${fieldIndex}-option-`, ''),
                        )
                        const newIndex = parseInt(
                          String(over.id).replace(`field-${fieldIndex}-option-`, ''),
                        )

                        const newOptions = arrayMove(field.options, oldIndex, newIndex)
                        reorderFieldOptions(fieldIndex, newOptions)
                      }
                    }}
                  >
                    <SortableContext
                      items={field.options.map(
                        (_, optionIndex) => `field-${fieldIndex}-option-${optionIndex}`,
                      )}
                      strategy={verticalListSortingStrategy}
                    >
                      <div className="space-y-2">
                        {field.options.map((option, optionIndex) => (
                          <SortableTemplateOptionItem
                            key={`field-${fieldIndex}-option-${optionIndex}`}
                            option={option}
                            fieldIndex={fieldIndex}
                            optionIndex={optionIndex}
                            errors={errors}
                            onUpdate={updateFieldOption}
                            onRemove={removeOptionFromField}
                          />
                        ))}
                      </div>
                    </SortableContext>
                  </DndContext>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="flex justify-end space-x-3 pt-4 border-t">
        <Button variant="ghost" onClick={props.onClose} disabled={isSubmitting}>
          Cancel
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting
            ? 'Saving…'
            : props.templateIdToEdit
              ? 'Update Template'
              : 'Create Template'}
        </Button>
      </div>
    </form>
  )
}

export default CustomFieldTemplateFormModal
