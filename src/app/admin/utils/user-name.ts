export const getUserName = (user: { name: string | null; email: string | null }) =>
  user.name ?? user.email ?? 'this user'

export const getAuthorName = (author: { name: string | null } | null | undefined) =>
  author ? (author.name ?? 'Unnamed user') : 'Deleted user'
