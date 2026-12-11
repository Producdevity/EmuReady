interface ThreadComment {
  id: string
  parentId: string | null
  createdAt: Date
  deletedAt: Date | null
  score: number
}

export type CommentNode<T extends ThreadComment> = T & {
  replies: CommentNode<T>[]
  replyCount: number
}

interface CommentPin<TUser> {
  pinnedCommentId: string | null
  pinnedAt: Date | null
  pinnedByUser: TUser | null
}

interface ThreadOptions<TUser> {
  sortBy: 'newest' | 'oldest' | 'popular' | 'score'
  pin: CommentPin<TUser>
}

/** Comments of a report as a tree: replies oldest first, a pinned comment on its own. */
export function buildCommentThread<T extends ThreadComment, TUser>(
  comments: readonly T[],
  options: ThreadOptions<TUser>,
) {
  const roots = buildCommentTree(comments).sort(compareBy(options.sortBy))
  const pinned = options.pin.pinnedCommentId
    ? findWithParent(roots, options.pin.pinnedCommentId)
    : null

  if (!pinned) return { comments: roots, pinnedComment: null }

  return {
    comments: pinned.parent ? roots : roots.filter((root) => root.id !== pinned.comment.id),
    pinnedComment: {
      comment: pinned.comment,
      isReply: Boolean(pinned.parent),
      parentId: pinned.parent?.id ?? null,
      pinnedBy: options.pin.pinnedByUser,
      pinnedAt: options.pin.pinnedAt,
    },
  }
}

/** The same comments as one list, oldest first, for clients that nest them on their own. */
export function flatCommentThread<T extends ThreadComment>(comments: readonly T[]): T[] {
  const shown = new Set<string>()
  const queue = buildCommentTree(comments)
  for (const node of queue) {
    shown.add(node.id)
    queue.push(...node.replies)
  }
  return comments.filter((comment) => shown.has(comment.id)).sort(compareBy('oldest'))
}

function buildCommentTree<T extends ThreadComment>(comments: readonly T[]): CommentNode<T>[] {
  const nodes = new Map<string, CommentNode<T>>()
  for (const comment of comments) nodes.set(comment.id, { ...comment, replies: [], replyCount: 0 })

  const roots: CommentNode<T>[] = []
  for (const node of nodes.values()) {
    const parent = node.parentId ? nodes.get(node.parentId) : undefined
    if (parent) parent.replies.push(node)
    else roots.push(node)
  }

  return pruneAndSort(roots)
}

// A deleted comment is only worth showing as the parent of replies that are still there.
function pruneAndSort<T extends ThreadComment>(nodes: CommentNode<T>[]): CommentNode<T>[] {
  for (const node of nodes) {
    node.replies = pruneAndSort(node.replies)
    node.replyCount = node.replies.length
  }
  return nodes.filter((node) => !node.deletedAt || node.replyCount > 0).sort(compareBy('oldest'))
}

function compareBy(sortBy: ThreadOptions<unknown>['sortBy']) {
  return (a: ThreadComment, b: ThreadComment) => {
    switch (sortBy) {
      case 'oldest':
        return a.createdAt.getTime() - b.createdAt.getTime()
      case 'popular':
      case 'score':
        return b.score - a.score
      case 'newest':
        return b.createdAt.getTime() - a.createdAt.getTime()
    }
  }
}

function findWithParent<T extends ThreadComment>(
  nodes: CommentNode<T>[],
  id: string,
  parent: CommentNode<T> | null = null,
): { comment: CommentNode<T>; parent: CommentNode<T> | null } | null {
  for (const node of nodes) {
    if (node.id === id) return { comment: node, parent }
    const match = findWithParent(node.replies, id, node)
    if (match) return match
  }
  return null
}
