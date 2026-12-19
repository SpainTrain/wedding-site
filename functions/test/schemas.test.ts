import { z, ZodError } from 'zod'

import {
  EventRecord,
  legacyEmail,
  EventRecordData,
  GuestRecord,
  GuestRecordData,
  InviteeRecord,
  InviteeRecordData,
  LodgingBooking,
  LodgingOptions,
  OverallRsvpDisposition,
  FoodDisposition,
  StreetViewStaticReqCallBody,
  StreetViewStaticResCallBody,
  VaxReqDisposition,
} from '../src/schemas'

const validInvitee = {
  name: 'Jane Public',
  addressee: 'Jane Public',
  email: 'jane@example.com',
  mobile: '+15555550123',
  street: '123 Main St',
  city: 'Springfield',
  state: 'IL',
  postal: '62701',
}

const validGuest = {
  firstName: 'Jane',
  lastName: 'Public',
  email: 'jane@example.com',
  mobile: '+15555550123',
  inviteeId: 'inv1',
}

const validEvent = {
  name: 'Rehearsal Dinner',
  locationName: 'The Lodge',
  location: {
    street: '1 Lodge Rd',
    city: 'Aspen',
    state: 'CO',
    postal: '81611',
  },
  description: 'Dinner',
  startDateTime: new Date('2025-06-01T23:00:00Z'),
  endDateTime: new Date('2025-06-02T02:00:00Z'),
}

/* Run a parse expected to fail and return the ZodError. */
const failure = (fn: () => unknown): ZodError => {
  try {
    fn()
  } catch (e) {
    expect(e).toBeInstanceOf(ZodError)
    return e as ZodError
  }
  throw new Error('expected parse to throw')
}

describe('enums', () => {
  it('OverallRsvpDisposition accepts exactly the known values', () => {
    expect(OverallRsvpDisposition.options).toEqual([
      'No Response',
      'Attending',
      'Regret',
    ])
    expect(OverallRsvpDisposition.parse('Attending')).toBe('Attending')
    expect(OverallRsvpDisposition.safeParse('attending').success).toBe(false)
  })

  it('FoodDisposition options', () => {
    expect(FoodDisposition.options).toEqual([
      'Not Yet Selected',
      'Vegetarian',
      'Seafood',
      'Fowl',
    ])
  })

  it('VaxReqDisposition options', () => {
    expect(VaxReqDisposition.options).toEqual([
      'Unviewed',
      'Viewed',
      'Accepted',
      'Rejected',
    ])
  })

  it('LodgingOptions has 12 options including the unselected sentinel', () => {
    expect(LodgingOptions.options).toHaveLength(12)
    expect(LodgingOptions.options[0]).toBe('Unselected/None')
    expect(LodgingOptions.options).toContain('3 Bdrm House')
  })

  it('reports an invalid enum value with the path and the allowed options', () => {
    const err = failure(() => OverallRsvpDisposition.parse('Maybe'))
    expect(err.issues).toHaveLength(1)
    expect(err.issues[0].path).toEqual([])
    // Issue code name differs across zod majors ("invalid_enum_value" in v3,
    // "invalid_value" in v4); this pins the v4 shape.
    expect(err.issues[0].code).toBe('invalid_value')
  })
})

describe('StreetViewStatic bodies', () => {
  it('req requires string location', () => {
    expect(StreetViewStaticReqCallBody.parse({ location: 'x' })).toEqual({
      location: 'x',
    })
    const err = failure(() => StreetViewStaticReqCallBody.parse({}))
    expect(err.issues[0].path).toEqual(['location'])
    expect(err.issues[0].code).toBe('invalid_type')
    expect(err.issues[0].message).toBe(
      'Invalid input: expected string, received undefined'
    )
  })

  it('rejects a non-string location', () => {
    const err = failure(() =>
      StreetViewStaticReqCallBody.parse({ location: 5 })
    )
    expect(err.issues[0].message).toBe(
      'Invalid input: expected string, received number'
    )
  })

  it('strips unknown keys by default', () => {
    expect(StreetViewStaticResCallBody.parse({ url: 'u', extra: 1 })).toEqual({
      url: 'u',
    })
  })
})

describe('InviteeRecordData', () => {
  it('applies defaults for omitted state fields', () => {
    expect(InviteeRecordData.parse(validInvitee)).toEqual({
      ...validInvitee,
      guestCount: 2,
      saveTheDateSent: false,
      invitationSent: false,
      overallRsvp: 'No Response',
    })
  })

  it('leaves optional keys (unit, lodgingBooking) absent, not undefined-keyed', () => {
    const parsed = InviteeRecordData.parse(validInvitee)
    expect('unit' in parsed).toBe(false)
    expect('lodgingBooking' in parsed).toBe(false)
  })

  it('does not override explicitly provided values with defaults', () => {
    const parsed = InviteeRecordData.parse({
      ...validInvitee,
      guestCount: 4,
      invitationSent: true,
      saveTheDateSent: true,
      overallRsvp: 'Attending',
      unit: '5',
    })
    expect(parsed).toMatchObject({
      guestCount: 4,
      invitationSent: true,
      saveTheDateSent: true,
      overallRsvp: 'Attending',
      unit: '5',
    })
  })

  it('applies the default when a defaulted key is explicitly undefined', () => {
    expect(
      InviteeRecordData.parse({ ...validInvitee, guestCount: undefined })
        .guestCount
    ).toBe(2)
  })

  it('does not apply a default for null', () => {
    const err = failure(() =>
      InviteeRecordData.parse({ ...validInvitee, guestCount: null })
    )
    expect(err.issues[0].path).toEqual(['guestCount'])
    expect(err.issues[0].message).toBe(
      'Invalid input: expected number, received null'
    )
  })

  it('does not coerce types (numeric string guestCount fails)', () => {
    expect(
      InviteeRecordData.safeParse({ ...validInvitee, guestCount: '3' }).success
    ).toBe(false)
  })

  it('strips unknown keys', () => {
    const parsed = InviteeRecordData.parse({ ...validInvitee, junk: true })
    expect('junk' in parsed).toBe(false)
  })

  it('validates email format with the exact v4 message', () => {
    const err = failure(() =>
      InviteeRecordData.parse({ ...validInvitee, email: 'not-an-email' })
    )
    expect(err.issues).toHaveLength(1)
    expect(err.issues[0]).toMatchObject({
      code: 'invalid_format',
      format: 'regex',
      path: ['email'],
      message: 'Invalid email address',
    })
  })

  it.each([
    ['plain', 'a@b.co', true],
    ['plus tag', 'jane+wedding@example.com', true],
    ['subdomain', 'jane@mail.example.co.uk', true],
    ['missing at', 'jane.example.com', false],
    ['missing domain', 'jane@', false],
    ['spaces', 'jane doe@example.com', false],
    ['empty', '', false],
  ])('email %s (%s) -> valid=%s', (_label, email, ok) => {
    expect(
      InviteeRecordData.safeParse({ ...validInvitee, email }).success
    ).toBe(ok)
  })

  it('collects every missing-field issue in one error, in schema order', () => {
    const err = failure(() => InviteeRecordData.parse({}))
    expect(err.issues.map((i) => i.path[0])).toEqual([
      'name',
      'addressee',
      'email',
      'mobile',
      'street',
      'city',
      'state',
      'postal',
    ])
    expect(err.issues.every((i) => i.code === 'invalid_type')).toBe(true)
  })

  it('flatten() groups messages by field', () => {
    const err = failure(() => InviteeRecordData.parse({ name: 1 }))
    const flat = err.flatten() as {
      formErrors: string[]
      fieldErrors: Record<string, string[]>
    }
    expect(flat.formErrors).toEqual([])
    expect(flat.fieldErrors.name).toEqual([
      'Invalid input: expected string, received number',
    ])
    expect(flat.fieldErrors.email).toEqual([
      'Invalid input: expected string, received undefined',
    ])
  })

  it('rejects a bad overallRsvp', () => {
    const err = failure(() =>
      InviteeRecordData.parse({ ...validInvitee, overallRsvp: 'Maybe' })
    )
    expect(err.issues[0].path).toEqual(['overallRsvp'])
  })

  it('rejects non-object input', () => {
    const err = failure(() => InviteeRecordData.parse('nope'))
    expect(err.issues[0].message).toBe(
      'Invalid input: expected object, received string'
    )
  })

  it('validates nested lodgingBooking with dates', () => {
    const lodgingBooking = {
      lodgingChoice: '2 Bdrm Condo',
      startDate: new Date('2025-06-01'),
      endDate: new Date('2025-06-04'),
    }
    expect(
      InviteeRecordData.parse({ ...validInvitee, lodgingBooking })
        .lodgingBooking
    ).toEqual(lodgingBooking)
    const err = failure(() =>
      InviteeRecordData.parse({
        ...validInvitee,
        lodgingBooking: { ...lodgingBooking, startDate: '2025-06-01' },
      })
    )
    expect(err.issues[0].path).toEqual(['lodgingBooking', 'startDate'])
    expect(err.issues[0].message).toBe(
      'Invalid input: expected date, received string'
    )
  })

  it('infers a type usable for firestore records', () => {
    const rec: z.infer<typeof InviteeRecordData> =
      InviteeRecordData.parse(validInvitee)
    expect(rec.guestCount).toBe(2)
  })
})

describe('LodgingBooking', () => {
  it('rejects an invalid Date object', () => {
    const r = LodgingBooking.safeParse({
      lodgingChoice: 'Studio',
      startDate: new Date('garbage'),
      endDate: new Date(),
    })
    expect(r.success).toBe(false)
    if (!r.success) {
      expect(r.error.issues[0].path).toEqual(['startDate'])
      expect(r.error.issues[0].message).toBe(
        'Invalid input: expected date, received Date'
      )
    }
  })
})

describe('InviteeRecord (extend)', () => {
  it('adds required id while keeping defaults', () => {
    const parsed = InviteeRecord.parse({ ...validInvitee, id: 'abc' })
    expect(parsed.id).toBe('abc')
    expect(parsed.guestCount).toBe(2)
  })

  it('requires id', () => {
    const err = failure(() => InviteeRecord.parse(validInvitee))
    expect(err.issues.map((i) => i.path)).toEqual([['id']])
  })
})

describe('GuestRecordData', () => {
  it('applies defaults', () => {
    // NB: the events* arrays are `.default([]).optional()`; in zod 3 the outer
    // optional short-circuits on undefined, so the default never applies.
    expect(GuestRecordData.parse(validGuest)).toEqual({
      ...validGuest,
      vaxRequirementDisposition: 'Unviewed',
      dinnerChoice: 'Not Yet Selected',
    })
  })

  it('event arrays are left undefined when omitted (default([]).optional() quirk) and kept when explicit', () => {
    const parsed = GuestRecordData.parse({
      ...validGuest,
      eventsInvited: ['e1', 'e2'],
    })
    expect(parsed.eventsInvited).toEqual(['e1', 'e2'])
    expect(parsed.eventsAttending).toBeUndefined()
    expect('eventsAttending' in parsed).toBe(false)
  })

  it('rejects empty-string event ids with the min(1) message and index path', () => {
    const err = failure(() =>
      GuestRecordData.parse({ ...validGuest, eventsInvited: ['e1', ''] })
    )
    expect(err.issues[0]).toMatchObject({
      code: 'too_small',
      path: ['eventsInvited', 1],
      message: 'Too small: expected string to have >=1 characters',
    })
  })

  it('rejects empty inviteeId', () => {
    const err = failure(() =>
      GuestRecordData.parse({ ...validGuest, inviteeId: '' })
    )
    expect(err.issues[0]).toMatchObject({
      code: 'too_small',
      path: ['inviteeId'],
    })
  })

  it('foodRestrictions is optional free text', () => {
    expect(
      GuestRecordData.parse({ ...validGuest, foodRestrictions: 'nuts' })
        .foodRestrictions
    ).toBe('nuts')
    expect('foodRestrictions' in GuestRecordData.parse(validGuest)).toBe(false)
  })

  it('rejects unknown dinner choice and vax disposition', () => {
    expect(
      GuestRecordData.safeParse({ ...validGuest, dinnerChoice: 'Steak' })
        .success
    ).toBe(false)
    expect(
      GuestRecordData.safeParse({
        ...validGuest,
        vaxRequirementDisposition: 'Maybe',
      }).success
    ).toBe(false)
  })

  it('validates email', () => {
    expect(
      GuestRecordData.safeParse({ ...validGuest, email: 'x' }).success
    ).toBe(false)
  })

  it('GuestRecord extends with id', () => {
    expect(GuestRecord.parse({ ...validGuest, id: 'g1' }).id).toBe('g1')
    expect(GuestRecord.safeParse(validGuest).success).toBe(false)
  })
})

describe('EventRecordData', () => {
  it('defaults dressCode to Casual; allGuestsInvited stays undefined when omitted', () => {
    const parsed = EventRecordData.parse(validEvent)
    expect(parsed.dressCode).toBe('Casual')
    // .default(false).optional(): zod 3 yields undefined, not false, when omitted
    expect(parsed.allGuestsInvited).toBeUndefined()
  })

  it('rejects empty dressCode (min(1) precedes default)', () => {
    const err = failure(() =>
      EventRecordData.parse({ ...validEvent, dressCode: '' })
    )
    expect(err.issues[0].path).toEqual(['dressCode'])
    expect(err.issues[0].code).toBe('too_small')
  })

  it('requires Date objects, not ISO strings', () => {
    const err = failure(() =>
      EventRecordData.parse({
        ...validEvent,
        startDateTime: '2025-06-01T23:00:00Z',
      })
    )
    expect(err.issues[0].path).toEqual(['startDateTime'])
    expect(err.issues[0].message).toBe(
      'Invalid input: expected date, received string'
    )
  })

  it('reports nested location errors with full path', () => {
    const err = failure(() =>
      EventRecordData.parse({
        ...validEvent,
        location: { street: 's', city: 'c', state: 'st' },
      })
    )
    expect(err.issues.map((i) => i.path)).toEqual([['location', 'postal']])
  })

  it('keeps optional imageUrl / shuttle when provided', () => {
    const parsed = EventRecordData.parse({
      ...validEvent,
      imageUrl: 'http://x/y.png',
      shuttle: 'Leaves 5pm',
      allGuestsInvited: true,
    })
    expect(parsed).toMatchObject({
      imageUrl: 'http://x/y.png',
      shuttle: 'Leaves 5pm',
      allGuestsInvited: true,
    })
  })

  it('EventRecord requires id', () => {
    expect(EventRecord.parse({ ...validEvent, id: 'e1' }).id).toBe('e1')
    expect(EventRecord.safeParse(validEvent).success).toBe(false)
  })
})

describe('parse / safeParse API surface', () => {
  it('safeParse returns a discriminated union', () => {
    const ok = StreetViewStaticReqCallBody.safeParse({ location: 'a' })
    expect(ok.success).toBe(true)
    const bad = StreetViewStaticReqCallBody.safeParse(undefined)
    expect(bad.success).toBe(false)
    if (!bad.success) {
      expect(bad.error).toBeInstanceOf(ZodError)
      expect(bad.error.issues[0].message).toBe(
        'Invalid input: expected object, received undefined'
      )
    }
  })
})

describe('email / url acceptance (characterization of zod 3.17.9)', () => {
  // Results below were produced by zod 3.17.9's z.string().email()
  const emailCases: Array<[string, boolean]> = [
    ['josé@example.com', true],
    ['"quoted"@example.com', true],
    ['user@localhost', false],
    ['name@example.c', false],
    ['trailing.@example.com', false],
    ["o'brien@example.com", true],
    ['first.last+tag@sub.example.co.uk', true],
    ['UPPER@EXAMPLE.COM', true],
  ]
  it.each(emailCases)('legacyEmail %s -> %s', (email, ok) => {
    expect(legacyEmail.safeParse(email).success).toBe(ok)
    expect(InviteeRecordData.shape.email.safeParse(email).success).toBe(ok)
    expect(GuestRecordData.shape.email.safeParse(email).success).toBe(ok)
  })

  const urlCases: Array<[string, boolean]> = [
    ['https://example.com/a.png', true],
    ['http://localhost:3000', true],
    ['mailto:a@example.com', true],
    ['example.com', false],
    [
      'https://firebasestorage.googleapis.com/v0/b/x.appspot.com/o/a%20b.png?alt=media',
      true,
    ],
  ]
  it.each(urlCases)('z.url() %s -> %s', (url, ok) => {
    expect(z.url().safeParse(url).success).toBe(ok)
  })
})
