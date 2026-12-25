'use client'

import { type Control, Controller, type FieldPath, type FieldValues } from 'react-hook-form'
import { getFieldControlProps, Slider } from '@/components/ui'
import { getRatingColors } from '@/data/ratings'

interface PerformanceScale {
  id: number
  label: string
  rank: number
  description: string | null
}

interface Props<TFieldValues extends FieldValues> {
  control: Control<TFieldValues, unknown, unknown>
  name: FieldPath<TFieldValues>
  scales: readonly PerformanceScale[] | undefined
  errorMessage?: string
}

export function RatingField<TFieldValues extends FieldValues>(props: Props<TFieldValues>) {
  const scales = (props.scales ?? []).toSorted((a, b) => b.rank - a.rank)
  const error = props.errorMessage

  return (
    <Controller
      name={props.name}
      control={props.control}
      render={({ field }) => {
        const position = scales.findIndex((scale) => scale.id === Number(field.value))
        const chosen = scales[position]

        return (
          <div className="rounded-card bg-well p-4.5 shadow-sunken">
            {scales.length > 0 && (
              <Slider
                {...getFieldControlProps({ id: field.name, error, isRequired: true })}
                ref={field.ref}
                label="Rating"
                stops={scales.map((scale) => ({
                  label: scale.label,
                  className: getRatingColors(scale.rank).fill,
                }))}
                value={chosen ? position : null}
                onChange={(index) => field.onChange(scales[index].id)}
                onBlur={field.onBlur}
                lit="after"
                hasStopLabels
              />
            )}
            {error ? (
              <p id={`${field.name}-error`} className="mt-3.5 font-medium text-danger">
                {error}
              </p>
            ) : (
              <p className="mt-3.5 min-h-6">
                {chosen?.description && (
                  <>
                    <b className="font-semibold">{chosen.label}</b>{' '}
                    <span className="text-soft">{chosen.description}</span>
                  </>
                )}
              </p>
            )}
          </div>
        )
      }}
    />
  )
}
