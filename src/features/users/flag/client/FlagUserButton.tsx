'use client'

import { Flag } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui'
import { FlagUserDialog } from './FlagUserDialog'

interface Props {
  userId: string
  userName: string | null
}

export function FlagUserButton(props: Props) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button variant="ghost" size="sm" rounded icon={Flag} onClick={() => setOpen(true)}>
        Flag user
      </Button>
      {open && <FlagUserDialog {...props} onClose={() => setOpen(false)} />}
    </>
  )
}
