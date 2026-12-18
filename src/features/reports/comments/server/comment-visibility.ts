interface ThreadComment {
  id: string
  parentId: string | null
  userId: string
}

// Every ancestor counts: replies are refused anywhere in a subtree that pruning hides.
export function threadAuthorIds(comments: readonly ThreadComment[], commentId: string): string[] {
  const byId = new Map(comments.map((comment) => [comment.id, comment]))
  const authors = new Set<string>()
  const visited = new Set<string>()
  let current = byId.get(commentId)
  while (current && !visited.has(current.id)) {
    visited.add(current.id)
    authors.add(current.userId)
    current = current.parentId ? byId.get(current.parentId) : undefined
  }
  return [...authors]
}

// Replies go with their hidden parent; otherwise they would surface as top-level comments.
// Pass the whole thread, including deleted comments and those of banned users, or replies under
// them are missed.
export function hiddenCommentSubtreeIds(
  thread: readonly ThreadComment[],
  hiddenUserIds: readonly string[],
): Set<string> {
  const removed = new Set<string>()
  if (hiddenUserIds.length === 0) return removed

  const hidden = new Set(hiddenUserIds)
  const childrenByParent = new Map<string, string[]>()
  for (const comment of thread) {
    if (!comment.parentId) continue
    const children = childrenByParent.get(comment.parentId) ?? []
    children.push(comment.id)
    childrenByParent.set(comment.parentId, children)
  }

  const queue = thread.filter((comment) => hidden.has(comment.userId)).map((c) => c.id)
  while (queue.length > 0) {
    const id = queue.pop()
    if (id === undefined || removed.has(id)) continue
    removed.add(id)
    queue.push(...(childrenByParent.get(id) ?? []))
  }
  return removed
}

/** Deleted comments stay in a thread as a placeholder for their replies, without their text. */
export function withoutDeletedText<T extends { content: string; deletedAt: Date | null }>(
  comment: T,
): T {
  return comment.deletedAt ? { ...comment, content: '' } : comment
}
