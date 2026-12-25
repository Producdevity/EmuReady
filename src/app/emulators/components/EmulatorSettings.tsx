import { DetailList, DetailRow } from '@/components/ui'
import { type EmulatorSettings as Settings } from '@/features/reports/ratings/shared/report-ratings.schemas'

interface Props {
  settings: Settings['settings']
}

export function EmulatorSettings(props: Props) {
  if (props.settings.length === 0) return null

  return (
    <section className="mt-7">
      <h3 className="text-lg font-semibold">Most used settings</h3>
      <p className="mb-3.5 text-soft">
        In reports rated Great or better, where they differ from the default.
      </p>
      <DetailList>
        {props.settings.map((setting) => (
          <DetailRow key={setting.id} label={setting.label}>
            {setting.value}
            <span className="ml-2 inline-block font-normal whitespace-nowrap text-soft tabular-nums">
              {`${setting.count.toLocaleString('en')} of ${setting.total.toLocaleString('en')}`}
            </span>
          </DetailRow>
        ))}
      </DetailList>
    </section>
  )
}
