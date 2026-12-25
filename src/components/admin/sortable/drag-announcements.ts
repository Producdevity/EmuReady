import { type Announcements, type UniqueIdentifier } from '@dnd-kit/core'

/** What a screen reader says while something is dragged. */
export function getDragAnnouncements(
  getName: (id: UniqueIdentifier) => string | undefined,
): Announcements {
  const nameOf = (id: UniqueIdentifier) => getName(id) ?? 'an empty place'

  return {
    onDragStart: ({ active }) => `Picked up ${nameOf(active.id)}.`,
    onDragOver: ({ active, over }) =>
      over
        ? `${nameOf(active.id)} is over ${nameOf(over.id)}.`
        : `${nameOf(active.id)} is outside.`,
    onDragEnd: ({ active, over }) =>
      over
        ? `${nameOf(active.id)} was dropped at ${nameOf(over.id)}.`
        : `${nameOf(active.id)} was not moved.`,
    onDragCancel: ({ active }) => `${nameOf(active.id)} was not moved.`,
  }
}
