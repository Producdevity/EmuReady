import { type DeveloperVerification } from './developer-verification.repository'

export function toHandheldVerification(verification: DeveloperVerification) {
  return {
    id: verification.id,
    listingId: verification.reportId,
    verifiedBy: verification.verifiedBy,
    verifiedAt: verification.verifiedAt,
    notes: verification.notes,
    developer: verification.developer,
  }
}

export function toPcVerification(verification: DeveloperVerification) {
  return {
    id: verification.id,
    pcListingId: verification.reportId,
    verifiedBy: verification.verifiedBy,
    verifiedAt: verification.verifiedAt,
    notes: verification.notes,
    developer: verification.developer,
  }
}
