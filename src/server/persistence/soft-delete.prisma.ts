export const NOT_DELETED = { deletedAt: null } as const
export const ONLY_DELETED = { deletedAt: { not: null } } as const
