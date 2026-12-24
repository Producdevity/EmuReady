import { describe, expect, it, vi } from 'vitest'
import { MAX_TITLE_CANDIDATES } from '@/features/games/title-match/shared/title-match.schemas'
import { TitleMatchService } from './title-match.service'
import type { TitleMatchRepository } from './title-match.repository'

const systemId = '00000000-0000-4000-8000-000000000001'

function serviceFinding(found: Awaited<ReturnType<TitleMatchRepository['findByTitles']>>) {
  const findByTitles = vi.fn<TitleMatchRepository['findByTitles']>().mockResolvedValue(found)
  return { findByTitles, service: new TitleMatchService({ findByTitles }) }
}

function game(entry: number, title: string, handheldReportCount = 0) {
  return { entry, id: `${title}-${handheldReportCount}`, title, handheldReportCount }
}

describe('TitleMatchService', () => {
  it('answers in request order, also for a title without games', async () => {
    const { service } = serviceFinding([game(2, 'Tekken 3'), game(0, 'Doom')])

    const { matches } = await service.match(
      ['Doom', 'Unknown', 'Tekken 3'].map((title) => ({ title, systemId })),
      false,
    )

    expect(matches.map(({ candidates }) => candidates.map(({ title }) => title))).toEqual([
      ['Doom'],
      [],
      ['Tekken 3'],
    ])
  })

  it('orders by likeness, then by reports', async () => {
    const { service } = serviceFinding([
      game(0, 'Tekken 3 Tag', 50),
      game(0, 'Tekken 3', 1),
      game(0, 'TEKKEN 3', 9),
    ])

    const { matches } = await service.match([{ title: 'Tekken III', systemId }], false)

    expect(matches[0]?.candidates.map(({ title }) => title)).toEqual([
      'TEKKEN 3',
      'Tekken 3',
      'Tekken 3 Tag',
    ])
  })

  it('asks once for all titles and limits the candidates', async () => {
    const { service, findByTitles } = serviceFinding(
      Array.from({ length: 30 }, (_, index) => game(0, `Mario ${index}`)),
    )

    const { matches } = await service.match(
      ['Mario', 'Zelda'].map((title) => ({ title, systemId })),
      true,
    )

    expect(findByTitles).toHaveBeenCalledOnce()
    expect(findByTitles).toHaveBeenCalledWith(
      [
        { entry: 0, systemId, texts: ['mario'] },
        { entry: 1, systemId, texts: ['zelda'] },
      ],
      true,
    )
    expect(matches[0]?.candidates).toHaveLength(MAX_TITLE_CANDIDATES)
  })
})
