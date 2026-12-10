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
          <SelectorField
            {...field}
            selected={
              selected
                ? {
                    leftContent: (
                      <div
                        className={cn(
                          'w-12 h-12 rounded-lg flex items-center justify-center',
                          performanceColorMap[selected.rank] ?? defaultPerformanceColor,
                        )}
                      >
                        <Zap className="w-6 h-6" />
                      </div>
                    ),
                    title: selected.label,
                    subtitle: selected.description ?? undefined,
                    onClear: () => performance.onChange(undefined),
                  }
                : null
            }
          >
            <SelectInput
              {...getSelectorFieldProps(field)}
              label={field.label}
              hideLabel
              leftIcon={<Zap className="w-5 h-5" />}
              options={scales.map((scale) => ({ id: String(scale.id), name: scale.label }))}
              value=""
              onChange={(event) =>
                performance.onChange(event.target.value ? Number(event.target.value) : undefined)
              }
            />
          </SelectorField>
        )
      }}
    />
  )
}
