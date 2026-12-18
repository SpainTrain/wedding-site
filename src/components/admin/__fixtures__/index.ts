import { z } from 'zod'
import { define } from 'cooky-cutter'

import {
  FoodDisposition,
  GuestRecord,
  InviteeRecord,
  OverallRsvpDisposition,
  VaxReqDisposition,
} from '../../../../functions/src/schemas'

export type Invitee = z.infer<typeof InviteeRecord>
export type Guest = z.infer<typeof GuestRecord>

export const inviteeFactory = define<Invitee>({
  id: (i: number) => `invitee-${i}`,
  name: (i: number) => `Invitee ${i}`,
  addressee: (i: number) => `The Invitee ${i} Family`,
  email: (i: number) => `invitee${i}@example.com`,
  mobile: '555-0100',
  street: '1 Main St',
  unit: '',
  city: 'Townsville',
  state: 'VA',
  postal: '22967',
  guestCount: 2,
  saveTheDateSent: false,
  invitationSent: false,
  overallRsvp: OverallRsvpDisposition.enum['No Response'],
})

export const guestFactory = define<Guest>({
  id: (i: number) => `guest-${i}`,
  firstName: (i: number) => `First${i}`,
  lastName: (i: number) => `Last${i}`,
  email: (i: number) => `guest${i}@example.com`,
  mobile: '555-0199',
  inviteeId: 'invitee-unset',
  vaxRequirementDisposition: VaxReqDisposition.enum.Unviewed,
  dinnerChoice: FoodDisposition.enum['Not Yet Selected'],
})

export const guestOf = (invitee: Invitee, overrides: Partial<Guest> = {}) =>
  guestFactory({ inviteeId: invitee.id, ...overrides })

// Three invitees: no guests, at max guests, and an ordinary one with room.
export const emptyInvitee: Invitee = inviteeFactory({
  id: 'inv-empty',
  name: 'Empty Household',
  email: 'empty@example.com',
  guestCount: 2,
})
export const fullInvitee: Invitee = inviteeFactory({
  id: 'inv-full',
  name: 'Full Family',
  email: 'full@example.com',
  guestCount: 2,
  overallRsvp: OverallRsvpDisposition.enum.Attending,
})
export const ordinaryInvitee: Invitee = inviteeFactory({
  id: 'inv-ordinary',
  name: 'Ordinary Pair',
  email: 'ordinary@example.com',
  guestCount: 4,
  overallRsvp: OverallRsvpDisposition.enum.Regret,
})
export const invitees: Invitee[] = [emptyInvitee, fullInvitee, ordinaryInvitee]

// Six guests. Where a guest's email equals its invitee's email, that guest IS
// the invitee, which gets the "Add Guest" action instead of "Remove Guest".
export const fullSelf = guestOf(fullInvitee, {
  id: 'g-full-self',
  firstName: 'Fran',
  lastName: 'Full',
  email: fullInvitee.email,
})
export const fullPlusOne = guestOf(fullInvitee, {
  id: 'g-full-plus',
  firstName: 'Fred',
  lastName: 'Full',
  email: 'fred.full@example.com',
})
export const ordinarySelf = guestOf(ordinaryInvitee, {
  id: 'g-ord-self',
  firstName: 'Olive',
  lastName: 'Ordinary',
  email: ordinaryInvitee.email,
  dinnerChoice: FoodDisposition.enum.Seafood,
})
export const ordinaryPlusOne = guestOf(ordinaryInvitee, {
  id: 'g-ord-plus',
  firstName: 'Otto',
  lastName: 'Ordinary',
  email: 'otto.ordinary@example.com',
})
export const ordinaryKid = guestOf(ordinaryInvitee, {
  id: 'g-ord-kid',
  firstName: 'Opal',
  lastName: 'Ordinary',
  email: 'opal.ordinary@example.com',
})
export const orphanGuest = guestOf(
  inviteeFactory({ id: 'inv-missing' }), // never added to `invitees`
  {
    id: 'g-orphan',
    firstName: 'Orla',
    lastName: 'Orphan',
    email: 'orla.orphan@example.com',
  }
)
export const guests: Guest[] = [
  fullSelf,
  fullPlusOne,
  ordinarySelf,
  ordinaryPlusOne,
  ordinaryKid,
  orphanGuest,
]
