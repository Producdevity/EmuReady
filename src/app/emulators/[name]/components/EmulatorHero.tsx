import { Code, Globe, Smartphone } from 'lucide-react'
import Link from 'next/link'
import { type ReactNode } from 'react'
import { systemAnchor } from '@/app/emulators/emulator-ranking'
import { CatalogHero } from '@/components/catalog/CatalogHero'
import { EmulatorLogo } from '@/components/icons'
import { AddReportLinks } from '@/components/listings/AddReportLinks'
import { Button, Skeleton } from '@/components/ui'
import { TranslatableMarkdown } from '@/components/ui/markdown/TranslatableMarkdown'
import { filteredReportsHref } from '@/features/reports/list/shared/report-links'
import { type EmulatorRecord } from '@/server/db/seo-queries'
import { formatCountLabel } from '@/utils/text'

interface Props {
  emulator: EmulatorRecord
  /** Undefined until it is known. */
  reportCount: number | undefined
  pcReportCount: number
  /** How the emulator is rated. */
  children: ReactNode
}

export function EmulatorHero(props: Props) {
  const { emulator, reportCount } = props
  const links = [
    { label: 'Website', url: emulator.officialUrl, icon: Globe },
    { label: 'Source code', url: emulator.repositoryUrl, icon: Code },
    { label: 'Android releases', url: emulator.androidGithubRepoUrl, icon: Smartphone },
  ].flatMap(({ label, url, icon }) => (url ? [{ label, url, icon }] : []))

  return (
    <CatalogHero
      breadcrumbs={[{ label: 'Emulators', href: '/emulators' }]}
      title={
        <div className="flex items-center gap-4 desk:gap-6">
          <EmulatorLogo
            name={emulator.name}
            logo={emulator.logo}
            size="lg"
            className="size-19 rounded-list text-3xl desk:size-26 desk:rounded-card"
          />
          <h1 className="min-w-0 text-hero wrap-anywhere">{emulator.name}</h1>
        </div>
      }
      aside={props.children}
    >
      {emulator.systems.length > 0 && (
        <ul aria-label="Systems" className="mt-4.5 flex flex-wrap gap-3">
          {emulator.systems.map((system) => (
            <li key={system.id}>
              <Button asChild variant="secondary" size="sm">
                <Link href={`/emulators#${systemAnchor(system.name)}`}>{system.name}</Link>
              </Button>
            </li>
          ))}
        </ul>
      )}
      {emulator.description && (
        <div className="mt-4 max-w-150 text-soft">
          <TranslatableMarkdown content={emulator.description} preserveWhitespace />
        </div>
      )}
      {reportCount === undefined ? (
        <Skeleton className="mt-5 h-11.5 w-full max-w-80 rounded-button" />
      ) : (
        <div className="mt-5 flex flex-wrap gap-3 max-sm:*:flex-auto">
          {reportCount > props.pcReportCount && (
            <Button asChild>
              <Link href={filteredReportsHref('handheld', 'emulator', emulator.id)}>
                {formatCountLabel('Handheld Report', reportCount - props.pcReportCount)}
              </Link>
            </Button>
          )}
          {props.pcReportCount > 0 && (
            <Button asChild variant="secondary">
              <Link href={filteredReportsHref('pc', 'emulator', emulator.id)}>
                {formatCountLabel('PC Report', props.pcReportCount)}
              </Link>
            </Button>
          )}
          <AddReportLinks secondary={reportCount > 0} />
        </div>
      )}
      {links.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-3 max-sm:*:flex-auto">
          {links.map((link) => (
            <li key={link.label}>
              <Button asChild variant="secondary" size="sm" icon={link.icon} className="w-full">
                <a href={link.url} target="_blank" rel="noopener noreferrer">
                  {link.label}
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
              </Button>
            </li>
          ))}
        </ul>
      )}
    </CatalogHero>
  )
}
