/** The group as something that moves among the groups. */
export function getGroupSortId(groupId: string) {
  return `group-${groupId}`
}

/** The group as a place for settings. Null stands for the settings without a group. */
export function getGroupDropId(groupId: string | null) {
  return `group-settings-${groupId ?? 'none'}`
}
