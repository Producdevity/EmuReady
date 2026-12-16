import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createApiWrapper } from '@/test/api'
import { Role } from '@orm'
import VoteAuthorSection from './VoteAuthorSection'

interface VotesInput {
  authorId: string
  page: number
}

const authors = [
  { id: 'author-ana', name: 'Ana', email: 'ana@example.com', role: Role.USER },
  { id: 'author-ben', name: 'Ben', email: 'ben@example.com', role: Role.USER },
]

const loadVotes = vi.fn()
function getAuthorField() {
  return screen.getByRole('combobox', { name: 'Author' })
}

function mount() {
  render(<VoteAuthorSection />, {
    wrapper: createApiWrapper({
      'users.searchUsers': () => authors,
      'voteInvestigation.getVotesOnAuthorListings': loadVotes,
    }),
  })
  return userEvent.setup()
}

async function chooseAuthor(user: ReturnType<typeof userEvent.setup>, name: string) {
  await user.click(getAuthorField())
  await user.keyboard(name)
  await user.click(await screen.findByRole('option', { name: new RegExp(name) }))
}

describe('votes on the reports of an author', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    loadVotes.mockImplementation(({ authorId, page }: VotesInput) => ({
      items: [
        {
          voterId: 'voter',
          voterName: `Voter on page ${page} of ${authorId}`,
          totalVotes: 3,
          upvotes: 1,
          downvotes: 2,
        },
      ],
      pagination: { total: 50, pages: 2, page, limit: 25 },
    }))
  })

  it('loads nothing until an author is chosen', () => {
    mount()
    expect(loadVotes).not.toHaveBeenCalled()
  })

  it('starts at the first page again for another author', async () => {
    const user = mount()
    await chooseAuthor(user, 'Ana')
    expect(await screen.findByText('Voter on page 1 of author-ana')).toBeVisible()

    await user.click(screen.getAllByRole('button', { name: /next/i })[0])
    expect(await screen.findByText('Voter on page 2 of author-ana')).toBeVisible()

    await chooseAuthor(user, 'Ben')
    expect(await screen.findByText('Voter on page 1 of author-ben')).toBeVisible()
    expect(loadVotes).not.toHaveBeenCalledWith(
      expect.objectContaining({ authorId: 'author-ben', page: 2 }),
    )
  })

  it('removes the votes when the author is cleared', async () => {
    const user = mount()
    await chooseAuthor(user, 'Ana')
    expect(await screen.findByText('Voter on page 1 of author-ana')).toBeVisible()

    await user.click(screen.getByRole('button', { name: 'Clear Author' }))

    await waitFor(() => expect(screen.queryByText(/Voter on page/)).not.toBeInTheDocument())
    expect(getAuthorField()).toHaveTextContent('Search for the targeted author...')
    expect(loadVotes).toHaveBeenCalledTimes(1)
  })
})
