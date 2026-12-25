import Link from 'next/link'
import { DetailList, DetailRow } from '@/components/ui'
import {
  AVERAGE_FPS_FIELD_NAME,
  DRIVER_VERSION_FIELD_NAME,
  EMULATOR_VERSION_FIELD_NAME,
  GAME_VERSION_FIELD_NAME,
  MEDIA_URL_FIELD_NAME,
  YOUTUBE_FIELD_NAME,
} from '@/constants/customFields'
import { REPORT_KINDS } from '@/data/report-kinds'
import { emulatorHref } from '@/utils/catalog-address'
import { isCustomFieldValueEmpty } from '@/utils/custom-fields'
import { formatCustomFieldValue } from '@/utils/format-custom-field-value'
import { type ReportPart } from './report'
import { ReportFactLink } from './ReportFactLink'

export function ReportFacts(props: ReportPart) {
  const { customFieldValues, emulator, game } = props.report

  function getFact(name: string): string | null {
    const answer = customFieldValues.find((value) => value.customFieldDefinition.name === name)
    return answer && !isCustomFieldValueEmpty(answer.value) ? formatCustomFieldValue(answer) : null
  }

  const version = getFact(EMULATOR_VERSION_FIELD_NAME)
  const driver = getFact(DRIVER_VERSION_FIELD_NAME)
  const gameVersion = getFact(GAME_VERSION_FIELD_NAME)
  const averageFps = getFact(AVERAGE_FPS_FIELD_NAME)
  const media = getFact(MEDIA_URL_FIELD_NAME)
  const video = getFact(YOUTUBE_FIELD_NAME)

  return (
    <DetailList>
      <DetailRow label="Emulator">
        <Link href={emulatorHref(emulator)} className="relative touch-area hover:text-accent">
          {version ? `${emulator.name} ${version}` : emulator.name}
        </Link>
      </DetailRow>
      {driver && <DetailRow label="Driver">{driver}</DetailRow>}
      {gameVersion && <DetailRow label="Game version">{gameVersion}</DetailRow>}
      {averageFps && <DetailRow label="Average FPS">{averageFps}</DetailRow>}
      {media && (
        <DetailRow label="Screenshots, blog post">
          <ReportFactLink href={media} />
        </DetailRow>
      )}
      {video && (
        <DetailRow label="YouTube">
          <ReportFactLink href={video} />
        </DetailRow>
      )}
      <DetailRow label="System">
        <Link
          href={`${REPORT_KINDS[props.reportType].path}?systemIds=${game.system.id}`}
          className="relative touch-area hover:text-accent"
        >
          {game.system.name}
        </Link>
      </DetailRow>
    </DetailList>
  )
}
