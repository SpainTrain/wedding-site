import { Timestamp } from 'firebase/firestore'

import { getEventDoc, getGuestDoc, getInviteeDoc } from '../firestore'

jest.mock('../config', () => ({ getFirebase: jest.fn(() => ({ db: {} })) }))
jest.mock('firebase/firestore', () => ({
  ...jest.requireActual<typeof import('firebase/firestore')>(
    'firebase/firestore'
  ),
  collection: jest.fn(() => ({
    withConverter: (converter: unknown) => ({ converter }),
  })),
  doc: jest.fn(() => ({
    withConverter: (converter: unknown) => ({ converter }),
  })),
}))

type Conv = {
  toFirestore: (d: unknown) => Record<string, unknown>
  fromFirestore: (snap: unknown, opts?: unknown) => Record<string, unknown>
}
const conv = (ref: unknown) => (ref as { converter: Conv }).converter
const snap = (id: string, data: unknown) => ({ id, data: () => data })

const invitee = {
  name: 'Pat',
  addressee: 'Pat & Co',
  email: 'pat@example.com',
  mobile: '5551234567',
  street: '1 Main',
  city: 'Boston',
  state: 'MA',
  postal: '02110',
}
const guest = {
  firstName: 'Ann',
  lastName: 'Lee',
  email: 'ann@example.com',
  mobile: '555',
  inviteeId: 'inv1',
}
const eventData = {
  name: 'Ceremony',
  locationName: 'Chapel',
  location: { street: '1', city: 'c', state: 's', postal: 'p' },
  description: 'd',
  startDateTime: new Date('2022-09-10T20:00:00Z'),
  endDateTime: new Date('2022-09-10T22:00:00Z'),
}

describe('invitee converter', () => {
  const c = conv(getInviteeDoc('x'))

  it('fromFirestore applies defaults and attaches id', () => {
    expect(c.fromFirestore(snap('i1', invitee))).toStrictEqual({
      id: 'i1',
      ...invitee,
      guestCount: 2,
      saveTheDateSent: false,
      invitationSent: false,
      overallRsvp: 'No Response',
    })
  })

  it('fromFirestore converts lodging Timestamps to Dates', () => {
    const start = new Date('2022-09-09T04:00:00Z')
    const end = new Date('2022-09-11T04:00:00Z')
    const out = c.fromFirestore(
      snap('i1', {
        ...invitee,
        lodgingBooking: {
          lodgingChoice: 'Studio',
          startDate: Timestamp.fromDate(start),
          endDate: Timestamp.fromDate(end),
        },
      })
    )
    const lb = out.lodgingBooking as Record<string, unknown>
    expect(lb.startDate).toBeInstanceOf(Date)
    expect((lb.startDate as Date).getTime()).toBe(start.getTime())
    expect((lb.endDate as Date).getTime()).toBe(end.getTime())
    expect(lb.lodgingChoice).toBe('Studio')
  })

  it('fromFirestore rejects bad data', () => {
    expect(() =>
      c.fromFirestore(snap('i1', { ...invitee, email: 'x' }))
    ).toThrow()
  })

  it('fromFirestore strips unknown keys', () => {
    expect(
      c.fromFirestore(snap('i1', { ...invitee, extra: 1 }))
    ).not.toHaveProperty('extra')
  })

  it('toFirestore strips undefined, id and unknown keys; keeps given values', () => {
    const out = c.toFirestore({
      ...invitee,
      id: 'i1',
      unit: undefined,
      extra: 1,
    })
    expect(out).toStrictEqual(invitee)
  })

  it('toFirestore does not add defaults to partial data', () => {
    expect(c.toFirestore({ name: 'Z' })).toStrictEqual({ name: 'Z' })
  })
})

describe('guest converter', () => {
  const c = conv(getGuestDoc('x'))

  it('fromFirestore applies defaults and attaches id', () => {
    expect(c.fromFirestore(snap('g1', guest))).toStrictEqual({
      id: 'g1',
      ...guest,
      // NOTE: `.default([]).optional()` -> zod 3 leaves these omitted
      vaxRequirementDisposition: 'Unviewed',
      dinnerChoice: 'Not Yet Selected',
    })
  })

  it('fromFirestore keeps provided values', () => {
    const out = c.fromFirestore(
      snap('g1', {
        ...guest,
        dinnerChoice: 'Seafood',
        eventsInvited: ['e1'],
        foodRestrictions: 'nuts',
      })
    )
    expect(out).toMatchObject({
      dinnerChoice: 'Seafood',
      eventsInvited: ['e1'],
      foodRestrictions: 'nuts',
    })
  })

  it('toFirestore strips id and undefined; no defaults added', () => {
    expect(
      c.toFirestore({ ...guest, id: 'g1', foodRestrictions: undefined })
    ).toStrictEqual(guest)
  })

  it('fromFirestore rejects empty inviteeId', () => {
    expect(() =>
      c.fromFirestore(snap('g1', { ...guest, inviteeId: '' }))
    ).toThrow()
  })
})

describe('event converter', () => {
  const c = conv(getEventDoc('x'))

  it('toFirestore converts Dates to Timestamps and applies defaults', () => {
    const out = c.toFirestore(eventData)
    expect(out.startDateTime).toBeInstanceOf(Timestamp)
    expect((out.startDateTime as Timestamp).toMillis()).toBe(
      eventData.startDateTime.getTime()
    )
    expect((out.endDateTime as Timestamp).toMillis()).toBe(
      eventData.endDateTime.getTime()
    )
    expect(out.dressCode).toBe('Casual')
  })

  it('fromFirestore converts Timestamps to Dates, applies dressCode default, attaches id', () => {
    const out = c.fromFirestore(
      snap('e1', {
        ...eventData,
        startDateTime: Timestamp.fromDate(eventData.startDateTime),
        endDateTime: Timestamp.fromDate(eventData.endDateTime),
      })
    )
    expect(out.id).toBe('e1')
    expect(out.startDateTime).toBeInstanceOf(Date)
    expect((out.startDateTime as Date).toISOString()).toBe(
      '2022-09-10T20:00:00.000Z'
    )
    expect((out.endDateTime as Date).toISOString()).toBe(
      '2022-09-10T22:00:00.000Z'
    )
    expect(out.dressCode).toBe('Casual')
    expect(out).not.toHaveProperty('allGuestsInvited')
  })

  it('round-trips through toFirestore -> fromFirestore', () => {
    const stored = c.toFirestore(eventData)
    const back = c.fromFirestore(snap('e1', stored))
    expect(back).toStrictEqual({ id: 'e1', ...eventData, dressCode: 'Casual' })
  })
})
