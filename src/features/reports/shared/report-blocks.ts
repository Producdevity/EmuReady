type AuthorIds = readonly (string | null)[]

export interface ReportBlockGuard {
  hiddenUserIds(viewerId: string | null | undefined): Promise<string[]>
  assertReportVisible(viewerId: string | null | undefined, authorId: string | null): Promise<void>
  assertCanInteract(actorId: string, contentAuthorIds: AuthorIds): Promise<void>
  assertCanVote(
    actorId: string,
    contentAuthorIds: AuthorIds,
    vote: { existing: boolean | null; next: boolean | null },
  ): Promise<void>
}
