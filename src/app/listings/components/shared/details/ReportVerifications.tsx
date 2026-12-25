'use client'

import { BadgeCheck } from 'lucide-react'
import { useState } from 'react'
import { List, ListRow, LocalizedDate, Modal } from '@/components/ui'
import { type DetailedReport } from './report'

interface Props {
  emulatorName: string
  verifications: DetailedReport['developerVerifications']
}

export function ReportVerifications(props: Props) {
  const [isOpen, setIsOpen] = useState(false)
  const { emulatorName, verifications } = props
  if (verifications.length === 0) return null

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="relative flex min-h-7 touch-area cursor-pointer items-center gap-1.5 text-left text-sm font-medium text-success hover:underline"
      >
        <BadgeCheck aria-hidden className="size-4 shrink-0" />
        {verifications.length === 1
          ? `Verified by a developer of ${emulatorName}`
          : `Verified by ${verifications.length} developers of ${emulatorName}`}
      </button>
      <Modal isOpen={isOpen} onClose={() => setIsOpen(false)} title="Verified by a developer">
        <List>
          {verifications.map((verification) => (
            <ListRow
              key={verification.id}
              title={verification.developer.name ?? 'Anonymous'}
              detail={<LocalizedDate date={verification.verifiedAt} format="date" />}
              href={`/users/${verification.developer.id}`}
            />
          ))}
        </List>
      </Modal>
    </>
  )
}
