import { X } from 'lucide-react'
import { EmulatorLogo } from '@/components/icons'
import { Button } from '@/components/ui'
import { cn } from '@/lib/utils'
import { EMULATOR_LOGOS } from './emulator-logos'

interface Props {
  name: string
  /** Empty while there is no logo. */
  value: string
  onChange: (logo: string) => void
  error?: string
}

export function LogoPicker(props: Props) {
  // Older emulators store the PNG name of the same picture.
  const chosen = props.value.replace(/\.png$/, '.webp')

  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 font-medium">Logo</legend>
      <div className="mb-3 flex items-center gap-3">
        <EmulatorLogo name={props.name} logo={props.value || null} />
        <p className="min-w-0 flex-1 text-sm wrap-anywhere text-soft">
          {props.value || 'No logo. The first letter of the name is shown.'}
        </p>
        {props.value && (
          <Button variant="secondary" size="sm" icon={X} onClick={() => props.onChange('')}>
            Remove logo
          </Button>
        )}
      </div>
      <div className="relative grid max-h-60 grid-cols-[repeat(auto-fill,minmax(3.25rem,1fr))] justify-items-center gap-2 overflow-y-auto rounded-control bg-well p-3 shadow-sunken">
        {EMULATOR_LOGOS.map((logo) => {
          const name = logo.replace(/\.webp$/, '')
          return (
            <button
              key={logo}
              type="button"
              title={name}
              aria-label={name}
              aria-pressed={chosen === logo}
              onClick={() => props.onChange(logo)}
              className={cn(
                'cursor-pointer rounded-xl p-1.5 hover:bg-accent/10',
                chosen === logo && 'ring-[0.1875rem] ring-accent',
              )}
            >
              <EmulatorLogo name={name} logo={logo} />
            </button>
          )
        })}
      </div>
      {props.error && <p className="mt-2 text-sm text-danger">{props.error}</p>}
    </fieldset>
  )
}
