'use client'

import { Zap } from 'lucide-react'
import { type Control, Controller, type FieldPath, type FieldValues } from 'react-hook-form'
import { SelectInput } from '@/components/ui'
import { performanceColorMap, defaultPerformanceColor } from '@/data/styles'
import { cn } from '@/lib/utils'
import { getSelectorFieldProps, SelectorField } from './SelectorField'

interface PerformanceScale {
  id: number
  label: string
  rank: number
  description: string | null
}

interface Props<TFieldValues extends FieldValues = FieldValues> {
  control: Control<TFieldValues>
  name: FieldPath<TFieldValues>
  performanceScalesData: PerformanceScale[] | undefined
  errorMessage?: string
}

export function PerformanceSelector<TFieldValues extends FieldValues = FieldValues>(
  props: Props<TFieldValues>,
) {
  const scales = props.performanceScalesData ?? []
  const field = {
    id: 'report-performance',
    label: 'Performance',
    errorMessage: props.errorMessage,
  }

  return (
    <Controller
      name={props.name}
      control={props.control}
      render={({ field: performance }) => {
        const selected = scales.find((scale) => scale.id === Number(performance.value))

        return (
          <SelectorField {...field}>
            <SelectInput
              {...getSelectorFieldProps(field)}
              label={field.label}
              hideLabel
              leftIcon={
                <span
                  className={cn(
                    'flex size-5 items-center justify-center rounded',
                    selected && (performanceColorMap[selected.rank] ?? defaultPerformanceColor),
                  )}
                >
                  <Zap className="size-4" />
                </span>
              }
              options={scales.map((scale) => ({ id: String(scale.id), name: scale.label }))}
              value={selected ? String(selected.id) : ''}
              onChange={(event) => {
                // A rating is required, so the empty option doesn't replace one.
                if (event.target.value) performance.onChange(Number(event.target.value))
              }}
            />
            {selected?.description && (
              <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
                {selected.description}
              </p>
            )}
          </SelectorField>
        )
      }}
    />
  )
}
