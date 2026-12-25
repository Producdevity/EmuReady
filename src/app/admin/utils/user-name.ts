/** The name in a sentence such as "Lift the ban of tarn?". */
export const getUserName = (user: { name: string | null; email: string | null }) =>
  user.name ?? user.email ?? 'this user'
