'use client'

import { useRef } from 'react'
import { MarkdownRenderer, Card, Section } from '@/components/ui'
import { api } from '@/lib/api'
import { AppHero } from './components/AppHero'
import { BetaCard } from './components/BetaCard'
import { FileCheck } from './components/FileCheck'
import { InstallSteps } from './components/InstallSteps'
import { LiteSection } from './components/LiteSection'
import { PageCode } from './components/PageCode'
import { type AppRelease, useReleaseDownload } from './useReleaseDownload'

export function DownloadsPage() {
  const stepsRef = useRef<HTMLDivElement>(null)
  const releaseQuery = api.releases.latest.useQuery({ channel: 'stable' })
  const download = useReleaseDownload()
  const release = releaseQuery.data

  async function startStable(stable: AppRelease) {
    await download.start(stable, 'emuready')
    stepsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }

  return (
    <div className="page-width pt-5 pb-16 desk:pt-7">
      <AppHero
        query={releaseQuery}
        isStarting={download.pendingId !== null && download.pendingId === release?.id}
        isStarted={download.startedId !== null && download.startedId === release?.id}
        onDownload={startStable}
      />
      <div className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-x-8 gap-y-8 desk:mt-11 desk:grid-cols-[minmax(0,1fr)_25rem] desk:grid-rows-[auto_auto_auto_1fr]">
        <div ref={stepsRef} className="scroll-mb-4">
          <InstallSteps
            isStarted={download.startedId !== null && download.startedId === release?.id}
          />
        </div>
        <aside className="space-y-4.5 desk:sticky desk:top-(--header-height) desk:col-start-2 desk:row-span-4 desk:row-start-1 desk:self-start">
          <PageCode />
          <BetaCard download={download} />
        </aside>
        {release?.notes && (
          <Section title={`Changes in ${release.versionName}`}>
            <Card>
              <MarkdownRenderer content={release.notes} fallbackToPlainText />
            </Card>
          </Section>
        )}
        <LiteSection />
        {release && <FileCheck release={release} />}
      </div>
    </div>
  )
}
