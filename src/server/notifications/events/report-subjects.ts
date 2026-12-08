import { type ListingType } from '@/schemas/common'
import { NotificationSubjectType } from '@orm'

export function reportSubjectType(listingType: ListingType) {
  return listingType === 'handheld'
    ? NotificationSubjectType.LISTING
    : NotificationSubjectType.PC_LISTING
}

export function commentSubjectType(listingType: ListingType) {
  return listingType === 'handheld'
    ? NotificationSubjectType.COMMENT
    : NotificationSubjectType.PC_COMMENT
}
