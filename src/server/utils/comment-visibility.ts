interface ThreadComment {
  id: string
  parentId: string | null
  userId: string
}

/**
 * Removes comments written by hidden users together with every reply below them,
 * so replies to a hidden comment are not promoted to top-level comments.
 */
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
