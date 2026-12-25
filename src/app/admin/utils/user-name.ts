/** The name in a sentence such as "Lift the ban of tarn?". */
export const getUserName = (user: { name: string | null; email: string | null }) =>
  user.name ?? user.email ?? 'this user'

/** The name of an author, who may have deleted the account. */
export const getAuthorName = (author: { name: string | null } | null | undefined) =>
  author ? (author.name ?? 'Unnamed user') : 'Deleted user'
