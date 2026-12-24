'use client'

import { motion } from 'framer-motion'
import { User } from 'lucide-react'
import { Button } from '@/components/ui'
import { cn } from '@/lib/utils'
import { TONES } from './noticeTones'

interface Props {
  tone: keyof typeof TONES
  title: string
  description: string
  actionLabel: string
  onAction: () => void
}

export function AvailableNotice(props: Props) {
  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn(
        'bg-gradient-to-r from-gray-50 dark:from-gray-800/50 rounded-xl p-4 border border-gray-200 dark:border-gray-700',
        TONES[props.tone].available,
      )}
    >
      <div className="flex items-center gap-3 mb-2">
        <User className="w-4 h-4 text-gray-500 dark:text-gray-400" />
        <span className="text-sm font-medium text-gray-700 dark:text-gray-300">{props.title}</span>
      </div>
      <p className="text-xs text-gray-600 dark:text-gray-400 mb-3">{props.description}</p>
      <Button variant="secondary" size="sm" onClick={props.onAction} className="text-xs h-7 px-3">
        {props.actionLabel}
      </Button>
    </motion.div>
  )
}
