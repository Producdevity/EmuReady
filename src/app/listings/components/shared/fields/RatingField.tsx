'use client'

import { type Control, Controller, type FieldPath, type FieldValues } from 'react-hook-form'
import { getFieldControlProps, Slider, Verdict } from '@/components/ui'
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
          <div className="rounded-card bg-well p-4.5 shadow-sunken desk:px-6.5 desk:py-6">
            <Verdict
              key={chosen?.id}
              label={chosen?.label ?? 'Choose a rating'}
              rank={chosen?.rank}
              isMuted={!chosen}
              className={
                chosen &&
                'transition-[opacity,translate] duration-220 ease-spring starting:translate-y-1.75 starting:opacity-40'
              }
            />
            {error ? (
              <p
                id={`${field.name}-error`}
                className="mt-1 min-h-12 font-medium text-danger sm:min-h-6"
              >
                {`${error}.`}
              </p>
            ) : (
              <p className="mt-1 min-h-12 text-soft sm:min-h-6">
                {chosen ? chosen.description : 'Drag the slider or press a rating.'}
              </p>
            )}
            {scales.length > 0 && (
              <Slider
                {...getFieldControlProps({ id: field.name, error, isRequired: true })}
                ref={field.ref}
                label="Rating"
                isHeadingHidden
                stops={scales.map((scale) => ({
                  label: scale.label,
                  className: getRatingColors(scale.rank).fill,
                }))}
                value={chosen ? position : null}
                onChange={(index) => field.onChange(scales[index].id)}
                onBlur={field.onBlur}
                lit="after"
                hasStopLabels
                className="mt-4"
              />
            )}
          </div>
        )
      }}
    />
  )
}
