'use client'

import { type UserBanWithDetails } from '@/app/admin/user-bans/types'
import { Modal } from '@/components/ui'
import { BanDetailsContent } from './BanDetailsContent'

interface Props {
  isOpen: boolean
  onClose: () => void
  ban?: UserBanWithDetails
}

function BanDetailsModal(props: Props) {
  return (
    <Modal isOpen={props.isOpen} onClose={props.onClose} title="Ban Details" size="lg">
      {props.ban ? <BanDetailsContent ban={props.ban} onClose={props.onClose} /> : null}
    </Modal>
  )
}

export default BanDetailsModal
