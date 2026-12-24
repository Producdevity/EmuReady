import Link from 'next/link'
import { type ReactNode } from 'react'
import {
  Avatar,
  BannedUserBadge,
  DetailList,
  DetailRow,
  LocalizedDate,
  VerifiedDeveloperBadge,
} from '@/components/ui'
import { EMULATOR_VERSION_FIELD_NAME } from '@/schemas/submissionRisk'
import { type DetailedReport } from './report'

interface Props {
  report: DetailedReport
  hardware: ReactNode
}

export function ReportFacts(props: Props) {
  const { author, emulator, developerVerifications } = props.report
  const version = props.report.customFieldValues.find(
    (fieldValue) => fieldValue.customFieldDefinition.name === EMULATOR_VERSION_FIELD_NAME,
  )?.value

  return (
    <DetailList className="mt-4">
      {props.hardware}
      <DetailRow label="Emulator">
        <Link href={`/emulators?emulatorId=${emulator.id}`} className="hover:text-accent">
          {typeof version === 'string' ? `${emulator.name} ${version}` : emulator.name}
        </Link>
      </DetailRow>
      <DetailRow label="Author">
        <span className="flex flex-wrap items-center justify-end gap-x-2 gap-y-1">
          <Avatar name={author?.name} src={author?.profileImage} size="sm" />
          {author ? (
            <Link href={`/users/${author.id}`} className="hover:text-accent">
              {author.name ?? 'Anonymous'}
            </Link>
          ) : (
            'Anonymous'
          )}
          <BannedUserBadge isBanned={author?.isBanned ?? false} />
          {props.report.isVerifiedDeveloper && <VerifiedDeveloperBadge showText />}
        </span>
      </DetailRow>
      {developerVerifications.map((verification) => (
        <DetailRow key={verification.id} label="Verified by">
          <span className="text-success">{verification.developer.name ?? 'Unknown Developer'}</span>
          <span className="block text-sm font-normal text-soft">
            Developer, <LocalizedDate date={verification.verifiedAt} format="date" />
          </span>
        </DetailRow>
      ))}
    </DetailList>
  )
}
