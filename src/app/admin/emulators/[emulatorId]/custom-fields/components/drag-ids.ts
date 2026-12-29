export function getGroupSortId(groupId: string) {
  return `group-${groupId}`
}

export function getGroupDropId(groupId: string | null) {
  return `group-settings-${groupId ?? 'none'}`
}
