import { DetailList, DetailRow, Section } from '@/components/ui'
import { type RouterOutput } from '@/types/trpc'

interface Props {
  settings: RouterOutput['reportRatings']['emulatorSettings']['settings']
}

export function EmulatorSettings(props: Props) {
  if (props.settings.length === 0) return null

  return (
    <Section title="Most used settings">
      <p className="-mt-3 mb-4 text-soft">
        In reports rated Great or better, where they differ from the default.
      </p>
      <DetailList>
        {props.settings.map((setting) => (
          <DetailRow key={setting.id} label={setting.label}>
            {setting.value}
            <span className="ml-2 inline-block font-normal whitespace-nowrap text-soft tabular-nums">
              {`${setting.count.toLocaleString('en')} of ${setting.total.toLocaleString('en')}`}
              <span className="sr-only"> reports</span>
            </span>
          </DetailRow>
        ))}
      </DetailList>
    </Section>
  )
}
