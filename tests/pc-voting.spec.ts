import { test, expect } from './fixtures'
import { ensureApprovedPcListing } from './helpers/data-factory'
import { openReportToVoteOn, sendVote } from './helpers/votes'

test('signed-out visitors can read how votes work, and are asked to sign in to vote', async ({
  page,
}) => {
  await page.goto(await ensureApprovedPcListing())
  await expect(page.getByRole('button', { name: 'Sign in to vote' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Yes', exact: true })).toHaveCount(0)

  await page.getByRole('button', { name: 'How votes work' }).click()
  await expect(page.getByRole('dialog', { name: 'How Votes Work' })).toBeVisible()
})

test.describe('signed in', () => {
  test.use({ storageState: 'tests/.auth/user.json' })

  test('a vote on a PC Report is changed, kept through a reload and taken back', async ({
    page,
  }) => {
    await openReportToVoteOn(page, '/pc-listings')
    const yes = page.getByRole('button', { name: 'Yes', exact: true })
    const no = page.getByRole('button', { name: 'No', exact: true })

    if ((await yes.getAttribute('aria-pressed')) !== 'true') await sendVote(yes)
    await expect(yes).toHaveAttribute('aria-pressed', 'true')

    await sendVote(no)
    await expect(no).toHaveAttribute('aria-pressed', 'true')
    await expect(yes).toHaveAttribute('aria-pressed', 'false')

    await page.reload()
    await expect(no).toHaveAttribute('aria-pressed', 'true')

    await sendVote(no)
    await expect(no).toHaveAttribute('aria-pressed', 'false')
    await expect(yes).toHaveAttribute('aria-pressed', 'false')
  })
})
