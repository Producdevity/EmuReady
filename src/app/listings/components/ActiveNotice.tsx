'use client'

import { motion } from 'framer-motion'
import { User, Settings2 } from 'lucide-react'
import Link from 'next/link'
import { Button } from '@/components/ui'
import { cn } from '@/lib/utils'
import { TONES } from './noticeTones'

interface Props {
  tone: keyof typeof TONES
  title: string
  description: string
  manageLabel: string
  showAllLabel: string
  onShowAll: () => void
}

export function ActiveNotice(props: Props) {
  const tone = TONES[props.tone]

  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn('bg-gradient-to-r rounded-xl p-4 border', tone.active)}
    >
      <div className="flex items-center gap-3 mb-2">
        <User className={cn('w-4 h-4', tone.icon)} />
        <span className={cn('text-sm font-medium', tone.title)}>{props.title}</span>
      </div>
      <p className={cn('text-xs mb-3', tone.text)}>{props.description}</p>
      <div className="flex gap-2">
        <Link
          href="/profile?tab=devices"
          className={cn(
            'inline-flex items-center gap-1 text-xs text-white px-3 py-1.5 rounded-lg transition-colors font-medium',
            tone.link,
          )}
        >
          <Settings2 className="w-3 h-3" />
          {props.manageLabel}
        </Link>
        <Button
          variant="secondary"
          size="sm"
          onClick={props.onShowAll}
          className="text-xs h-7 px-2"
        >
          {props.showAllLabel}
        </Button>
      </div>
    </motion.div>
  )
}
