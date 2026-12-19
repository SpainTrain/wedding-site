import { z } from 'zod'

/**
 * zod 3.17.9's exact `.email()` regex (zod@3.17.9/lib/types.js). zod 4's
 * `z.email()` is stricter (rejects e.g. `josé@example.com` and
 * `"quoted"@example.com`), and stored 2022 Firestore data was validated by
 * this one, so a stricter check would make full parses of existing records
 * (and sign-in for those guests) throw. Use this everywhere an email is
 * validated.
 */
/* eslint-disable no-useless-escape -- verbatim zod 3.17.9 regex */
export const LEGACY_EMAIL_REGEX =
  /^(([^<>()[\]\.,;:\s@\"]+(\.[^<>()[\]\.,;:\s@\"]+)*)|(\".+\"))@(([^<>()[\]\.,;:\s@\"]+\.)+[^<>()[\]\.,;:\s@\"]{2,})$/i
/* eslint-enable no-useless-escape */
export const legacyEmail = z
  .string()
  .regex(LEGACY_EMAIL_REGEX, { message: 'Invalid email address' })

/**
 * Builds the schema used for PARTIAL writes (Firestore updates, `toFirestore`).
 *
 * zod 4 applies `.default()` values inside `.partial()` / `.optional()`, so a
 * plain `X.partial().parse({ a: 1 })` would add every defaulted key and a
 * subsequent `updateDoc` would overwrite those fields in Firestore. (zod 3
 * left omitted keys out.) This strips each field's `.default()` before making
 * it optional, preserving the zod 3 behavior: omitted keys stay omitted.
 */
type StripDefault<T> = T extends z.ZodDefault<infer Inner> ? Inner : T
export const partialWithoutDefaults = <S extends Record<string, z.ZodType>>(
  schema: z.ZodObject<S>
) => {
  const shape: Record<string, z.ZodType> = {}
  for (const [key, field] of Object.entries(
    schema.shape as Record<string, z.ZodType>
  )) {
    const base =
      field instanceof z.ZodDefault
        ? (field.removeDefault() as z.ZodType)
        : field
    shape[key] = base.optional()
  }
  return z.object(shape) as unknown as z.ZodObject<{
    [K in keyof S]: z.ZodOptional<StripDefault<S[K]>>
  }>
}

export const StreetViewStaticReqCallBody = z.object({
  location: z.string(),
})

export const StreetViewStaticResCallBody = z.object({
  url: z.string(),
})

export const OverallRsvpDisposition = z.enum([
  'No Response',
  'Attending',
  'Regret',
])

export const FoodDisposition = z.enum([
  'Not Yet Selected',
  'Vegetarian',
  'Seafood',
  'Fowl',
])

export const LodgingOptions = z.enum([
  'Unselected/None',
  'Studio',
  'Lodge Room',
  '1 Bdrm Condo',
  '2 Bdrm Condo',
  '3 Bdrm Condo',
  '4 Bdrm Condo',
  '5 Bdrm Condo',
  '2 Bdrm House',
  '3 Bdrm House',
  '4 Bdrm House',
  '5 Bdrm House',
])

export const LodgingBooking = z.object({
  lodgingChoice: LodgingOptions,
  startDate: z.date(),
  endDate: z.date(),
})

export const InviteeRecordData = z.object({
  name: z.string(),
  addressee: z.string(),
  email: legacyEmail,
  mobile: z.string(),
  street: z.string(),
  unit: z.string().optional(),
  city: z.string(),
  state: z.string(),
  postal: z.string(),

  // Guest Stuff
  guestCount: z.number().default(2),

  // State data
  saveTheDateSent: z.boolean().default(false),
  invitationSent: z.boolean().default(false),

  overallRsvp: OverallRsvpDisposition.default('No Response'),

  lodgingBooking: LodgingBooking.optional(),
})

export const InviteeRecord = InviteeRecordData.extend({
  id: z.string(),
  // ref: z.string(),
})

export const VaxReqDisposition = z.enum([
  'Unviewed',
  'Viewed',
  'Accepted',
  'Rejected',
])
export const GuestRecordData = z.object({
  firstName: z.string(),
  lastName: z.string(),
  email: legacyEmail,
  mobile: z.string(),
  inviteeId: z.string().min(1),
  eventsInvited: z.array(z.string().min(1)).optional(),
  eventsAttending: z.array(z.string().min(1)).optional(),
  eventsRegretting: z.array(z.string().min(1)).optional(),
  vaxRequirementDisposition: VaxReqDisposition.default('Unviewed'),
  dinnerChoice: FoodDisposition.default('Not Yet Selected'),
  foodRestrictions: z.string().optional(),
})

export const GuestRecord = GuestRecordData.extend({
  id: z.string(),
})

export const EventRecordData = z.object({
  name: z.string(),
  locationName: z.string(),
  location: z.object({
    street: z.string(),
    city: z.string(),
    state: z.string(),
    postal: z.string(),
  }),
  description: z.string(),
  dressCode: z.string().min(1).default('Casual'),
  startDateTime: z.date(),
  endDateTime: z.date(),

  imageUrl: z.string().optional(),
  shuttle: z.string().optional(),

  allGuestsInvited: z.boolean().optional(),
})

export const EventRecord = EventRecordData.extend({
  id: z.string(),
})
