'use client'

import { type ComponentProps } from 'react'
import { ReportAuthor } from '@/components/listings/ReportAuthor'
import { LocalizedDate } from '@/components/ui'

interface Props {
  author: ComponentProps<typeof ReportAuthor>['author']
  postedAt: Date
}

export function AuthorPanel(props: Props) {
  return (
    <div className="flex flex-col items-center gap-2 w-full md:w-auto md:min-w-[140px]">
      <ReportAuthor author={props.author} variant="card" />

      <div className="mt-4 pt-4 border-t border-gray-200 dark:border-gray-700">
        <div className="text-center">
          <div className="text-xs text-gray-500 dark:text-gray-400 mb-1">Posted</div>
          <div className="text-sm font-medium text-gray-700 dark:text-gray-300">
            <LocalizedDate date={props.postedAt} format="timeAgo" />
          </div>
          <div className="text-xs text-gray-400 dark:text-gray-500">
            <LocalizedDate date={props.postedAt} format="dateTime" />
          </div>
        </div>
      </div>
    </div>
  )
}
