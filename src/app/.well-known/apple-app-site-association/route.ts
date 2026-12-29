import { NextResponse } from 'next/server'
import { APP_SECTIONS, IOS_APP } from '@/lib/app-links'

const ANY_ID = [8, 4, 4, 4, 12].map((length) => '?'.repeat(length)).join('-')

/** Lets iPhones open links to these pages in the app. */
export function GET() {
  return NextResponse.json({
    applinks: {
      details: [
        {
          appIDs: [IOS_APP.id],
          components: APP_SECTIONS.map((section) => ({ '/': `/${section}/${ANY_ID}` })),
        },
      ],
    },
  })
}
