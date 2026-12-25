import { REPORT_KINDS } from '@/data/report-kinds'
import { type RouterOutput } from '@/types/trpc'
import { AuditAction, AuditEntityType } from '@orm'

type AuditLog = RouterOutput['auditLogs']['get']['logs'][number]

export const AUDIT_ACTION_NAMES: Record<AuditAction, string> = {
  [AuditAction.CREATE]: 'Added',
  [AuditAction.UPDATE]: 'Changed',
  [AuditAction.DELETE]: 'Deleted',
  [AuditAction.ARCHIVE]: 'Archived',
  [AuditAction.RESTORE]: 'Restored',
  [AuditAction.ERASE]: 'Erased',
  [AuditAction.APPROVE]: 'Approved',
  [AuditAction.REJECT]: 'Rejected',
  [AuditAction.ASSIGN]: 'Assigned',
  [AuditAction.UNASSIGN]: 'Unassigned',
  [AuditAction.BAN]: 'Banned',
  [AuditAction.UNBAN]: 'Lifted a ban',
  [AuditAction.PIN]: 'Pinned',
  [AuditAction.UNPIN]: 'Unpinned',
  [AuditAction.NULLIFY_VOTES]: 'Stopped counting votes',
  [AuditAction.RESTORE_VOTES]: 'Counted votes again',
}

export const AUDIT_KIND_NAMES: Record<AuditEntityType, string> = {
  [AuditEntityType.USER]: 'User',
  [AuditEntityType.USER_BAN]: 'Ban',
  [AuditEntityType.LISTING]: REPORT_KINDS.handheld.label,
  [AuditEntityType.PC_LISTING]: REPORT_KINDS.pc.label,
  [AuditEntityType.GAME]: 'Game',
  [AuditEntityType.PERMISSION]: 'Permission',
  [AuditEntityType.COMMENT]: 'Comment',
  [AuditEntityType.REPORT]: 'Flag',
  [AuditEntityType.EMULATOR]: 'Emulator',
  [AuditEntityType.VOTE]: 'Vote',
  [AuditEntityType.OTHER]: 'Other',
}

const OBJECTS: Record<AuditEntityType, string> = {
  [AuditEntityType.USER]: 'a user',
  [AuditEntityType.USER_BAN]: 'a ban',
  [AuditEntityType.LISTING]: `a ${REPORT_KINDS.handheld.label}`,
  [AuditEntityType.PC_LISTING]: `a ${REPORT_KINDS.pc.label}`,
  [AuditEntityType.GAME]: 'a game',
  [AuditEntityType.PERMISSION]: 'a permission',
  [AuditEntityType.COMMENT]: 'a comment',
  [AuditEntityType.REPORT]: 'a flag',
  [AuditEntityType.EMULATOR]: 'an emulator',
  [AuditEntityType.VOTE]: 'a vote',
  [AuditEntityType.OTHER]: 'something else',
}

/** Says what happened as a short sentence, for example "Deleted a Handheld Report". */
export function getAuditTitle(log: Pick<AuditLog, 'action' | 'entityType' | 'targetUser'>) {
  const person = log.targetUser?.name ?? 'a user'
  switch (log.action) {
    case AuditAction.BAN:
      return `Banned ${person}`
    case AuditAction.UNBAN:
      return `Lifted the ban of ${person}`
    case AuditAction.NULLIFY_VOTES:
      return `Stopped counting votes of ${person}`
    case AuditAction.RESTORE_VOTES:
      return `Counted votes of ${person} again`
    default:
      return `${AUDIT_ACTION_NAMES[log.action]} ${OBJECTS[log.entityType]}`
  }
}
