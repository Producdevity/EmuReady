import {
  HUMAN_VERIFICATION_ACTION,
  HUMAN_VERIFICATION_ERROR_CODES,
  type HumanVerificationErrorCode,
  type HumanVerificationRequiredData,
} from '@/features/human-verification/shared/constants'
import {
  BLOCKED_CONTENT_ERROR_CODE,
  type BlockedContentErrorData,
} from '@/features/user-blocks/shared/constants'
import { toArray } from '@/utils/array'
import { formatUserRole } from '@/utils/format'
import { type Role } from '@orm'

export const ERROR_CODES = {
  BAD_REQUEST: 'BAD_REQUEST',
  CONFLICT: 'CONFLICT',
  FORBIDDEN: 'FORBIDDEN',
  INTERNAL_SERVER_ERROR: 'INTERNAL_SERVER_ERROR',
  NOT_FOUND: 'NOT_FOUND',
  TOO_MANY_REQUESTS: 'TOO_MANY_REQUESTS',
  UNAUTHORIZED: 'UNAUTHORIZED',
} as const

export const APP_ERROR_CODES = {
  GAME_ALREADY_EXISTS: 'GAME_ALREADY_EXISTS',
  GAME_REJECTED: 'GAME_REJECTED',
  GAME_SUBMISSION_LIMIT_EXCEEDED: 'GAME_SUBMISSION_LIMIT_EXCEEDED',
  IGDB_BUSY: 'IGDB_BUSY',
  HUMAN_VERIFICATION_FAILED: HUMAN_VERIFICATION_ERROR_CODES.FAILED,
  HUMAN_VERIFICATION_REQUIRED: HUMAN_VERIFICATION_ERROR_CODES.REQUIRED,
  HUMAN_VERIFICATION_UNAVAILABLE: HUMAN_VERIFICATION_ERROR_CODES.UNAVAILABLE,
  BLOCKED_CONTENT: BLOCKED_CONTENT_ERROR_CODE,
} as const

export type ErrorCode = keyof typeof ERROR_CODES

export const ERROR_HTTP_STATUS: Record<ErrorCode, number> = {
  BAD_REQUEST: 400,
  CONFLICT: 409,
  FORBIDDEN: 403,
  INTERNAL_SERVER_ERROR: 500,
  NOT_FOUND: 404,
  TOO_MANY_REQUESTS: 429,
  UNAUTHORIZED: 401,
}

type DomainErrorInput = {
  kind: ErrorCode
  message: string
  details?: Record<string, unknown>
  cause?: Error
}

export class DomainError extends Error {
  readonly kind: ErrorCode
  readonly details?: Record<string, unknown>
  declare readonly cause?: Error

  constructor(input: DomainErrorInput) {
    super(input.message, { cause: input.cause })
    this.name = 'DomainError'
    this.kind = input.kind
    this.details = input.details
  }
}

export const ERROR_MESSAGES = {
  FORBIDDEN: 'You do not have permission to perform this action',
  INSUFFICIENT_PERMISSIONS: 'You do not have sufficient permissions',
  NOT_AUTHENTICATED: 'You must be logged in to perform this action',
  UNAUTHORIZED: 'You must be logged in to perform this action',

  ALREADY_EXISTS: 'A resource with this identifier already exists',
  NOT_FOUND: 'The requested resource was not found',

  INVALID_INPUT: 'The provided input is invalid',
  MISSING_REQUIRED_FIELD: 'A required field is missing',

  OPERATION_NOT_ALLOWED: 'This operation is not allowed',
  RESOURCE_IN_USE: 'Cannot delete resource as it is currently in use',
  TOO_MANY_REQUESTS: 'Rate limit exceeded. Please try again later.',

  DATABASE_ERROR: 'A database error occurred',
  EXTERNAL_SERVICE_ERROR: 'An external service error occurred',
} as const

export class AppError {
  static notAuthenticated(message?: string): never {
    throw new DomainError({
      kind: ERROR_CODES.UNAUTHORIZED,
      message: message ?? ERROR_MESSAGES.NOT_AUTHENTICATED,
    })
  }

  static unauthorized(message?: string): never {
    throw new DomainError({
      kind: ERROR_CODES.UNAUTHORIZED,
      message: message ?? ERROR_MESSAGES.UNAUTHORIZED,
    })
  }

  static forbidden(message?: string): never {
    throw new DomainError({
      kind: ERROR_CODES.FORBIDDEN,
      message: message ?? ERROR_MESSAGES.FORBIDDEN,
    })
  }

  static insufficientRole(requiredRole?: Role): never {
    const formattedRole = requiredRole ? formatUserRole(requiredRole) : null
    const message = formattedRole
      ? `You need ${formattedRole} role to perform this action`
      : ERROR_MESSAGES.INSUFFICIENT_PERMISSIONS

    throw new DomainError({ kind: ERROR_CODES.FORBIDDEN, message })
  }

  static insufficientPermissions(permissions: string | string[]): never {
    const message = `You need the following permissions: ${toArray(permissions).join(', ')}`
    throw new DomainError({ kind: ERROR_CODES.FORBIDDEN, message })
  }

  static notFound(resource?: string): never {
    const message = resource ? `${resource} not found` : ERROR_MESSAGES.NOT_FOUND

    throw new DomainError({ kind: ERROR_CODES.NOT_FOUND, message })
  }

  static alreadyExists(resource?: string, identifier?: string): never {
    let message: string = ERROR_MESSAGES.ALREADY_EXISTS

    if (resource && identifier) {
      message = `${resource} with ${identifier} already exists`
    } else if (resource) {
      message = `${resource} already exists`
    }

    throw new DomainError({ kind: ERROR_CODES.CONFLICT, message })
  }

  static conflict(message: string, details?: Record<string, unknown>): never {
    throw new DomainError({ kind: ERROR_CODES.CONFLICT, message, details })
  }

  static badRequest(message?: string, details?: Record<string, unknown>): never {
    throw new DomainError({
      kind: ERROR_CODES.BAD_REQUEST,
      message: message ?? ERROR_MESSAGES.INVALID_INPUT,
      details,
    })
  }

  static invalidInput(field?: string): never {
    const message = field ? `Invalid input for field: ${field}` : ERROR_MESSAGES.INVALID_INPUT

    throw new DomainError({ kind: ERROR_CODES.BAD_REQUEST, message })
  }

  static missingRequiredField(field: string): never {
    throw new DomainError({
      kind: ERROR_CODES.BAD_REQUEST,
      message: `Required field missing: ${field}`,
    })
  }

  // Shadow ban enforcement — deliberately vague to not reveal ban status
  static shadowBanned(): never {
    throw new DomainError({
      kind: ERROR_CODES.FORBIDDEN,
      message: 'Unable to perform this action',
    })
  }

  static resourceInUse(resource: string, count?: number): never {
    const message = count
      ? `Cannot delete ${resource} that is used in ${count} records`
      : `Cannot delete ${resource} as it is currently in use`

    throw new DomainError({ kind: ERROR_CODES.BAD_REQUEST, message })
  }

  static operationNotAllowed(operation?: string): never {
    const message = operation
      ? `Operation not allowed: ${operation}`
      : ERROR_MESSAGES.OPERATION_NOT_ALLOWED

    throw new DomainError({ kind: ERROR_CODES.BAD_REQUEST, message })
  }

  static tooManyRequests(message?: string, details?: Record<string, unknown>): never {
    throw new DomainError({
      kind: ERROR_CODES.TOO_MANY_REQUESTS,
      message: message ?? ERROR_MESSAGES.TOO_MANY_REQUESTS,
      details,
    })
  }

  static humanVerificationRequired(): never {
    const details = {
      code: APP_ERROR_CODES.HUMAN_VERIFICATION_REQUIRED,
      provider: 'turnstile',
      action: HUMAN_VERIFICATION_ACTION,
    } satisfies HumanVerificationRequiredData

    throw new DomainError({
      kind: ERROR_CODES.BAD_REQUEST,
      message: 'Please complete human verification to continue.',
      details,
    })
  }

  static humanVerificationFailed(message?: string): never {
    const details = {
      code: APP_ERROR_CODES.HUMAN_VERIFICATION_FAILED,
    } satisfies { code: HumanVerificationErrorCode }

    throw new DomainError({
      kind: ERROR_CODES.BAD_REQUEST,
      message: message ?? 'Human verification failed. Please try again.',
      details,
    })
  }

  static humanVerificationUnavailable(): never {
    const details = {
      code: APP_ERROR_CODES.HUMAN_VERIFICATION_UNAVAILABLE,
    } satisfies { code: HumanVerificationErrorCode }

    throw new DomainError({
      kind: ERROR_CODES.INTERNAL_SERVER_ERROR,
      message: 'Human verification is not configured.',
      details,
    })
  }

  static internalError(message?: string, cause?: Error): never {
    throw new DomainError({
      kind: ERROR_CODES.INTERNAL_SERVER_ERROR,
      message: message ?? 'An internal server error occurred',
      cause,
    })
  }

  // NOT_FOUND keeps clients from retrying and older clients treat it as a missing report.
  static blockedContent(message: string, details: BlockedContentErrorData): never {
    throw new DomainError({ kind: ERROR_CODES.NOT_FOUND, message, details })
  }

  static databaseError(operation?: string, cause?: Error): never {
    const message = operation ? `Database error during ${operation}` : ERROR_MESSAGES.DATABASE_ERROR

    throw new DomainError({ kind: ERROR_CODES.INTERNAL_SERVER_ERROR, message, cause })
  }

  static custom(code: ErrorCode, message: string): never {
    throw new DomainError({ kind: ERROR_CODES[code], message })
  }
}

function reportErrors(title: string, noun: string) {
  return {
    notFound: () => AppError.notFound(title),
    notDeleted: () => AppError.notFound(`Deleted ${noun}`),
    notPending: () => AppError.notFound(`Pending ${noun} not found or already processed`),
    alreadyPending: () => AppError.badRequest(`${title} is already in pending status`),
    canOnlyEditOwn: () => AppError.forbidden(`You can only edit your own ${noun}`),
    canOnlyDeleteOwn: () => AppError.forbidden(`You can only delete your own ${noun}s`),
    canOnlyDeletePending: () =>
      AppError.forbidden(`You can only delete your ${noun} while it is waiting for review`),
    cannotEditRejected: () => AppError.badRequest(`Rejected ${noun}s cannot be edited`),
    editTimeExpired: (timeLimitMinutes: number) =>
      AppError.badRequest(
        `You can only edit ${noun}s within ${timeLimitMinutes} minutes of approval`,
      ),
    requiresDeveloperToApprove: () =>
      AppError.forbidden(`You need to be at least a Developer to approve ${noun}s`),
    requiresDeveloperToReject: () =>
      AppError.forbidden(`You need to be at least a Developer to reject ${noun}s`),
    mustBeVerifiedToApprove: () =>
      AppError.forbidden(`You can only approve ${noun}s for emulators you are verified for`),
    mustBeVerifiedToReject: () =>
      AppError.forbidden(`You can only reject ${noun}s for emulators you are verified for`),
    cannotApproveBannedUser: (banReason: string) =>
      AppError.badRequest(
        `${title} rejected instead: its author is currently banned (${banReason})`,
      ),
  }
}

export class ResourceError {
  static deviceBrand = {
    notFound: () => AppError.notFound('Device brand'),
    alreadyExists: (name: string) => AppError.alreadyExists('Brand', `"${name}"`),
    inUse: (count: number) => AppError.resourceInUse('brand', count),
  }

  static apiKey = {
    notFound: (): never => AppError.notFound('API key'),
    invalid: (): never => AppError.unauthorized('Invalid or expired API key'),
    revoked: (): never => AppError.conflict('This API key has been revoked and cannot be rotated'),
  }

  static permission = {
    notFound: () => AppError.notFound('Permission'),
    alreadyExists: (name: string) => AppError.alreadyExists('Permission', `key "${name}"`),
    systemCannotBeDeleted: () => AppError.forbidden('System permissions cannot be deleted'),
    inUse: (count: number) => AppError.resourceInUse('permission', count),
  }

  static device = {
    notFound: () => AppError.notFound('Device'),
    alreadyExists: (modelName: string) =>
      AppError.conflict(`A device with model name "${modelName}" already exists for this brand`),
    inUse: (count: number) => AppError.resourceInUse('device', count),
  }

  static soc = {
    notFound: () => AppError.notFound('SoC'),
    alreadyExists: (name: string) => AppError.alreadyExists('SoC', `name "${name}"`),
    inUse: (count: number) => AppError.resourceInUse('SoC', count),
  }

  static system = {
    notFound: () => AppError.notFound('System'),
    alreadyExists: (name: string) => AppError.alreadyExists('System', `name "${name}"`),
    hasGames: (count: number) => AppError.resourceInUse('system', count),
    inUse: (count: number) => AppError.resourceInUse('system', count),
  }

  static game = {
    notFound: () => AppError.notFound('Game'),
    inUse: (count: number) => AppError.resourceInUse('game', count),
    alreadyExists: (title: string, systemName: string, existingGameId?: string) =>
      AppError.conflict(`A game titled "${title}" already exists for the system "${systemName}"`, {
        code: APP_ERROR_CODES.GAME_ALREADY_EXISTS,
        existingGameId,
        existingGameTitle: title,
        systemName,
      }),
    rejected: (gameId: string) =>
      AppError.conflict('This game was not approved', {
        code: APP_ERROR_CODES.GAME_REJECTED,
        gameId,
      }),
    alreadyProcessed: () => AppError.badRequest('Game has already been processed'),
    canOnlyEditOwn: () => AppError.forbidden('You can only edit your own games'),
    canOnlyEditPending: () => AppError.forbidden('You can only edit pending games'),
    submissionLimitExceeded: (gamesCount: number, listingsCount: number, buffer: number) =>
      AppError.badRequest(
        `You've submitted ${gamesCount} games but only ${listingsCount} compatibility reports. ` +
          `Please add ${gamesCount - listingsCount - buffer + 1} more compatibility report(s) before adding new games. ` +
          `This helps ensure every game has useful compatibility data.`,
        {
          code: APP_ERROR_CODES.GAME_SUBMISSION_LIMIT_EXCEEDED,
          gamesCount,
          listingsCount,
          buffer,
          reportsNeeded: gamesCount - listingsCount - buffer + 1,
        },
      ),
  }

  static emulator = {
    notFound: () => AppError.notFound('Emulator'),
    alreadyExists: (name: string) => AppError.alreadyExists('Emulator', `name "${name}"`),
    inUse: (count: number) => AppError.resourceInUse('emulator', count),
    canOnlyManageVerified: () =>
      AppError.forbidden('You can only manage emulators you are verified for'),
    requiresPermissionToDelete: () =>
      AppError.forbidden('You do not have permission to delete emulators'),
  }

  static listing = reportErrors('Report', 'report')

  static report(reportType: 'handheld' | 'pc') {
    return reportType === 'handheld' ? ResourceError.listing : ResourceError.pcListing
  }

  static pcListing = reportErrors('PC Report', 'PC report')

  static notification = {
    notFound: () => AppError.notFound('Notification'),
  }

  static customField = {
    notFound: () => AppError.notFound('Custom field'),
    alreadyExists: (name: string) =>
      AppError.conflict(`A custom field with name "${name}" already exists for this emulator`),
    invalidForEmulator: (fieldId: string, emulatorId: string) =>
      AppError.badRequest(
        `Invalid custom field definition ID: ${fieldId} for emulator ${emulatorId}`,
      ),
    canOnlyManageVerified: () =>
      AppError.forbidden('You can only manage custom fields for emulators you are verified for'),
  }

  static customFieldTemplate = {
    notFound: () => AppError.notFound('Custom field template'),
    alreadyExists: (name: string) =>
      AppError.conflict(`A custom field template with name "${name}" already exists`),
    fieldNamesMustBeUnique: () =>
      AppError.badRequest('Field names must be unique within a template'),
  }

  static performanceScale = {
    notFound: () => AppError.notFound('Performance scale'),
    labelExists: (label: string) => AppError.alreadyExists('Performance scale', `label "${label}"`),
    rankExists: (rank: number) => AppError.alreadyExists('Performance scale', `rank ${rank}`),
    rankAlreadyExists: (rank: number) =>
      AppError.alreadyExists('Performance scale', `rank ${rank}`),
    alreadyExists: (label: string) =>
      AppError.alreadyExists('Performance scale', `label "${label}"`),
    inUse: (count: number) => AppError.resourceInUse('performance scale', count),
  }

  static user = {
    notFound: () => AppError.notFound('User'),
    usernameExists: () => AppError.alreadyExists('User', 'this username'),
    cannotDeleteSelf: () => AppError.forbidden('You cannot delete your own account'),
    cannotDemoteSelf: () => AppError.forbidden('You cannot demote yourself from the admin role'),
    cannotChangeVotes: () =>
      AppError.forbidden('You can only change the votes of users with a lower role than yours'),
    profileNotAccessible: () => AppError.forbidden('This user profile is not accessible.'),
    needsPermissionToModifySuperAdmin: () =>
      AppError.forbidden('You need permission to modify super admin users'),
    needsPermissionToAssignSuperAdmin: () =>
      AppError.forbidden('You need permission to assign super admin role'),
    roleChanged: () =>
      AppError.conflict("This user's role was changed by someone else. Refresh and try again."),
    notInDatabase: (userId: string) =>
      AppError.internalError(`User with ID ${userId} not found in database`),
  }

  static comment = {
    noPermission: (action: string) =>
      AppError.forbidden(`You do not have permission to ${action} this comment`),
    notFound: () => AppError.notFound('Comment'),
    parentNotFound: () => AppError.notFound('Parent comment'),
    alreadyDeleted: () => AppError.badRequest('Comment is already deleted'),
    cannotEditDeleted: () => AppError.badRequest('Cannot edit a deleted comment'),
    alreadyPinned: () => AppError.conflict('A comment is already pinned for this resource'),
    notPinned: () => AppError.badRequest('There is no pinned comment to unpin'),
  }

  static userDevicePreference = {
    notFound: () => AppError.notFound('User device preference'),
    alreadyExists: () => AppError.alreadyExists('Device preference'),
    notInPreferences: () => AppError.notFound('Device not found in user preferences'),
  }

  static userSocPreference = {
    notFound: () => AppError.notFound('User SOC preference'),
    alreadyExists: () => AppError.alreadyExists('SOC preference'),
    notInPreferences: () => AppError.notFound('SOC not found in user preferences'),
  }

  static listingReport = {
    notFound: () => AppError.notFound('Report'),
    alreadyExists: () => AppError.conflict('You have already reported this compatibility report'),
    cannotReportOwnListing: () =>
      AppError.forbidden('You cannot report your own compatibility report'),
    cannotChangeFinalStatus: () =>
      AppError.conflict('Report has already been resolved or dismissed and cannot be reopened.'),
  }

  static pcListingReport = {
    notFound: () => AppError.notFound('PC report'),
    alreadyExists: () =>
      AppError.conflict('You have already reported this PC compatibility report'),
    cannotReportOwnListing: () =>
      AppError.forbidden('You cannot report your own PC compatibility report'),
    cannotChangeFinalStatus: () =>
      AppError.conflict('PC report has already been resolved or dismissed and cannot be reopened.'),
  }

  static reportFlag(reportType: 'handheld' | 'pc') {
    return reportType === 'handheld' ? ResourceError.listingReport : ResourceError.pcListingReport
  }

  static userBan = {
    notFound: () => AppError.notFound('User ban'),
    alreadyBanned: () => AppError.conflict('User already has an active ban'),
    cannotBanHigherRole: () =>
      AppError.forbidden('You cannot ban a user with equal or higher role than yours'),
    insufficientPermissions: () =>
      AppError.forbidden('You do not have sufficient permissions to ban this user'),
    alreadyInactive: () => AppError.badRequest('Ban is already inactive'),
    requiresModerator: () => AppError.forbidden('You need to be at least a Moderator to ban users'),
    requiresModeratorToUpdate: () =>
      AppError.forbidden('You need to be at least a Moderator to update bans'),
    requiresModeratorToLift: () =>
      AppError.forbidden('You need to be at least a Moderator to lift bans'),
    requiresAdminToArchive: () =>
      AppError.forbidden('You need to be at least an Admin to archive bans'),
  }

  static badge = {
    notFound: () => AppError.notFound('Badge'),
    alreadyExists: (name: string) =>
      AppError.conflict(`A badge with name "${name}" already exists`),
    inUse: (count: number) => AppError.resourceInUse('badge', count),
    inactive: () => AppError.badRequest('Cannot assign inactive badge'),
    alreadyAssigned: () => AppError.conflict('User already has this badge'),
    notAssigned: () => AppError.badRequest('User does not have this badge'),
  }

  static cpu = {
    notFound: () => AppError.notFound('CPU'),
    alreadyExists: (modelName: string) =>
      AppError.conflict(`A CPU with model name "${modelName}" already exists for this brand`),
    inUse: (count?: number) => AppError.resourceInUse('CPU', count),
  }

  static gpu = {
    notFound: () => AppError.notFound('GPU'),
    alreadyExists: (modelName: string) =>
      AppError.conflict(`A GPU with model name "${modelName}" already exists for this brand`),
    inUse: (count?: number) => AppError.resourceInUse('GPU', count),
  }

  static pcPreset = {
    notFound: () => AppError.notFound('PC preset'),
    alreadyExists: (name: string) =>
      AppError.conflict(`A PC preset with name "${name}" already exists for this user`),
    canOnlyViewOwn: () => AppError.forbidden('You can only view your own PC presets'),
    canOnlyEditOwn: () => AppError.forbidden('You can only edit your own PC presets'),
    canOnlyDeleteOwn: () => AppError.forbidden('You can only delete your own PC presets'),
  }

  static bookmark = {
    notFound: () => AppError.notFound('Bookmark'),
    cannotBookmarkNonApproved: () =>
      AppError.badRequest('Cannot bookmark a report that is not approved'),
  }

  static gameFollow = {
    notFound: () => AppError.notFound('Game follow'),
    cannotFollowNonApproved: () => AppError.badRequest('Cannot follow a game that is not approved'),
  }

  static social = {
    cannotFollowSelf: () => AppError.badRequest('Cannot follow yourself'),
    cannotFriendSelf: () => AppError.badRequest('Cannot send friend request to yourself'),
    cannotBlockSelf: () => AppError.badRequest('Cannot block yourself'),
    alreadyFriends: () => AppError.conflict('Already friends with this user'),
    friendRequestPending: () => AppError.conflict('Friend request already pending'),
    friendRequestNotFound: () => AppError.notFound('Friend request'),
    canOnlyRespondToOwnRequests: () =>
      AppError.forbidden('You can only respond to requests sent to you'),
    canOnlyViewOwnFriends: () => AppError.forbidden('You can only view your own friends'),
    requestAlreadyResponded: () =>
      AppError.badRequest('This request has already been responded to'),
    userBlocked: () => AppError.forbidden('Cannot interact with this user'),
    followsDisabled: () => AppError.forbidden('This user does not accept new followers'),
    friendRequestsDisabled: () => AppError.forbidden('This user does not accept friend requests'),
  }

  static userBlock = {
    reportAuthorBlocked: (authorId: string) =>
      AppError.blockedContent('You blocked the author of this Compatibility Report', {
        code: APP_ERROR_CODES.BLOCKED_CONTENT,
        blockedByViewer: true,
        userId: authorId,
      }),
    reportUnavailable: () =>
      AppError.blockedContent('This Compatibility Report is not available', {
        code: APP_ERROR_CODES.BLOCKED_CONTENT,
        blockedByViewer: false,
      }),
  }

  static account = {
    sessionNotFound: () => AppError.notFound('Session'),
  }

  static verification = {
    notFound: () => AppError.notFound('Verification'),
    canOnlyRemoveOwn: () => AppError.forbidden('You can only remove your own verifications'),
  }

  static verifiedDeveloper = {
    notFound: () => AppError.notFound('Verified Developer'),
    mustBeVerifiedToVerify: (emulatorName: string) =>
      AppError.badRequest(
        `You must be a verified developer for ${emulatorName} to verify reports for this emulator`,
      ),
    cannotVerifyOwnListings: () => AppError.forbidden('You cannot verify your own reports'),
    alreadyVerifiedListing: () => AppError.conflict('You have already verified this report'),
    userMustBeDeveloper: (userName: string, currentRole: string) =>
      AppError.forbidden(
        `${userName} must have the DEVELOPER role or higher to be verified as a developer. Current role: ${currentRole}`,
      ),
    userMustBeDeveloperToRemove: (userName: string, currentRole: string) =>
      AppError.forbidden(
        `${userName} must have the DEVELOPER role or higher to be removed as a verified developer. Current role: ${currentRole}`,
      ),
  }

  static trust = {
    adjustmentCannotBeZero: () => AppError.badRequest('Trust adjustment cannot be zero'),
  }
}
