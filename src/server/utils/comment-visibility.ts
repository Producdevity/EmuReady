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
export function pruneHiddenCommentSubtrees<T extends ThreadComment>(
  comments: readonly T[],
  hiddenUserIds: readonly string[],
): T[] {
  if (hiddenUserIds.length === 0) return [...comments]

  const hidden = new Set(hiddenUserIds)
  const childrenByParent = new Map<string, string[]>()
  for (const comment of comments) {
    if (!comment.parentId) continue
    const children = childrenByParent.get(comment.parentId) ?? []
    children.push(comment.id)
    childrenByParent.set(comment.parentId, children)
  }

  const removed = new Set<string>()
  const queue = comments.filter((comment) => hidden.has(comment.userId)).map((c) => c.id)
  while (queue.length > 0) {
    const id = queue.pop()
    if (id === undefined || removed.has(id)) continue
    removed.add(id)
    queue.push(...(childrenByParent.get(id) ?? []))
  }

  return comments.filter((comment) => !removed.has(comment.id))
}
