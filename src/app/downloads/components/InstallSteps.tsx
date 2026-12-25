import { Section } from '@/components/ui'
import { cn } from '@/lib/utils'

const STEPS = [
  {
    title: 'Open the downloaded file',
    detail: 'Find it in your notifications or in the Downloads folder.',
  },
  {
    title: 'Allow the browser to install apps',
    detail: 'Android opens the setting. You only allow this once.',
  },
  { title: 'Press Install', detail: 'An update keeps your settings.' },
]

interface Props {
  /** Marks the first step. */
  isStarted: boolean
}

export function InstallSteps(props: Props) {
  return (
    <Section title="Install the APK">
      <ol className="inset-lines rounded-card bg-card-face shadow-raised">
        {STEPS.map((step, index) => (
          <li key={step.title} className="flex min-h-17 items-center gap-4 px-4 py-3 desk:px-5">
            <span
              aria-hidden
              className={cn(
                'grid size-8.5 shrink-0 place-items-center rounded-full font-semibold transition-colors duration-200',
                props.isStarted && index === 0
                  ? 'bg-fill text-on-fill'
                  : 'bg-well text-soft shadow-sunken',
              )}
            >
              {index + 1}
            </span>
            <span>
              <span className="block font-semibold">{step.title}</span>
              <span className="block text-sm text-soft">{step.detail}</span>
            </span>
          </li>
        ))}
      </ol>
    </Section>
  )
}
