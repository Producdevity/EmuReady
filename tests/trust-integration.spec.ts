import { TrustAction } from '@orm'
import { test, expect } from './fixtures'
import {
  approvePendingPcListingByUrl,
  createPcListing,
  createPendingPcListingFixture,
  readTrustActions,
  rejectPendingPcListingByUrl,
  withContext,
} from './helpers/data-factory'
import { openReportToVoteOn, sendVote } from './helpers/votes'

const ACTOR_EMAIL = 'user@emuready.com'

async function expectTrustActions(since: Date, actions: TrustAction[]) {
  await expect.poll(() => readTrustActions(ACTOR_EMAIL, since)).toEqual(actions.toSorted())
}

test.describe('Trust of a user', () => {
  test('follows a report from the form to the approval', async ({ browser }) => {
    const start = new Date()
    let path = ''

    await withContext(browser, 'tests/.auth/user.json', async (page) => {
      path = await createPcListing(page)
    })
    await expectTrustActions(start, [TrustAction.LISTING_CREATED])

    await withContext(browser, 'tests/.auth/super_admin.json', (page) =>
      approvePendingPcListingByUrl(page, path),
    )
    await expectTrustActions(start, [TrustAction.LISTING_CREATED, TrustAction.LISTING_APPROVED])
  })

  test('falls when a report is rejected', async ({ browser }) => {
    const { path } = await createPendingPcListingFixture(ACTOR_EMAIL)
    const start = new Date()

    await withContext(browser, 'tests/.auth/super_admin.json', (page) =>
      rejectPendingPcListingByUrl(page, path),
    )
    await expectTrustActions(start, [TrustAction.LISTING_REJECTED])
  })

  test('follows a vote that is given, changed and taken back', async ({ browser }) => {
    await withContext(browser, 'tests/.auth/user.json', async (page) => {
      await openReportToVoteOn(page, '/listings')
      const yes = page.getByRole('button', { name: 'Yes', exact: true })
      const no = page.getByRole('button', { name: 'No', exact: true })
      for (const button of [yes, no]) {
        if ((await button.getAttribute('aria-pressed')) === 'true') await sendVote(button)
      }
      const start = new Date()

      await sendVote(yes)
      await expect(yes).toHaveAttribute('aria-pressed', 'true')
      await sendVote(no)
      await expect(no).toHaveAttribute('aria-pressed', 'true')
      await sendVote(no)
      await expect(no).toHaveAttribute('aria-pressed', 'false')

      await expectTrustActions(start, [
        TrustAction.UPVOTE,
        TrustAction.VOTE_CHANGE_REVERSAL,
        TrustAction.DOWNVOTE,
        TrustAction.VOTE_CHANGE_REVERSAL,
      ])
    })
  })
})
