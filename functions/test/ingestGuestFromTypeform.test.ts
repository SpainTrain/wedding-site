import {
  makePayload,
  payloadWithUnit,
  payloadWithoutUnit,
  cityAnswer,
  emailAnswer,
  nameAnswer,
  phoneAnswer,
  postalAnswer,
  stateAnswer,
  streetAnswer,
} from './fixtures/typeform'

const mockAdd = jest.fn()
const mockCollection = jest.fn((name: string) => ({ add: mockAdd, name }))
const mockFirestore = jest.fn(() => ({ collection: mockCollection }))

jest.mock('firebase-admin/firestore', () => ({
  getFirestore: () => mockFirestore(),
}))

jest.mock('firebase-functions', () => ({
  logger: { info: jest.fn(), debug: jest.fn(), error: jest.fn() },
}))

// Imported after jest.mock calls (hoisted by babel-jest/ts-jest).
import { ingestFromTypeform } from '../src/ingestGuestFromTypeform'

type Req = Parameters<typeof ingestFromTypeform>[0]
type Res = Parameters<typeof ingestFromTypeform>[1]

const run = async (body: unknown) => {
  const send = jest.fn()
  await ingestFromTypeform(
    { body } as unknown as Req,
    { send } as unknown as Res
  )
  return { send }
}

beforeEach(() => {
  jest.clearAllMocks()
  mockAdd
    .mockResolvedValueOnce({ id: 'invitee-doc-1' })
    .mockResolvedValueOnce({ id: 'guest-doc-1' })
})

afterEach(() => {
  mockAdd.mockReset()
})

describe('ingestFromTypeform', () => {
  it('writes an invitee then a guest and responds with the invitee record', async () => {
    const { send } = await run(payloadWithUnit())

    expect(mockCollection.mock.calls.map((c) => c[0])).toEqual([
      'invitees',
      'guests',
    ])
    expect(mockAdd).toHaveBeenCalledTimes(2)

    const invitee = mockAdd.mock.calls[0][0]
    expect(invitee).toEqual({
      name: 'Jane Q. Public',
      addressee: 'Jane Q. Public',
      email: 'jane.public@example.com',
      mobile: '+15555550123',
      street: '123 Main St',
      unit: 'Apt 4B',
      city: 'Springfield',
      state: 'IL',
      postal: '62701',
      invitationSent: false,
      saveTheDateSent: false,
      guestCount: 2,
      overallRsvp: 'No Response',
    })

    expect(mockAdd.mock.calls[1][0]).toEqual({
      email: 'jane.public@example.com',
      mobile: '+15555550123',
      firstName: 'Jane',
      lastName: 'Public',
      inviteeId: 'invitee-doc-1',
      eventsAttending: [],
      eventsInvited: [],
      eventsRegretting: [],
      vaxRequirementDisposition: 'Unviewed',
      dinnerChoice: 'Not Yet Selected',
    })

    expect(send).toHaveBeenCalledTimes(1)
    expect(send).toHaveBeenCalledWith(invitee)
  })

  it('handles the 7-answer (no unit) payload', async () => {
    await run(payloadWithoutUnit())
    expect(mockAdd.mock.calls[0][0]).not.toHaveProperty('unit')
    expect(mockAdd.mock.calls[1][0].inviteeId).toBe('invitee-doc-1')
  })

  it('does not copy invitee-only fields (address, rsvp) onto the guest', async () => {
    await run(payloadWithUnit())
    const guest = mockAdd.mock.calls[1][0]
    for (const k of ['street', 'city', 'postal', 'overallRsvp', 'name']) {
      expect(guest).not.toHaveProperty(k)
    }
  })

  it('splits a middle name / initial away from first and last', async () => {
    // payload name is "Jane Q. Public": middle is dropped from the guest record
    await run(payloadWithUnit())
    const guest = mockAdd.mock.calls[1][0]
    expect(guest.firstName).toBe('Jane')
    expect(guest.lastName).toBe('Public')
  })

  it('uses first/last parsed from names with titles and suffixes', async () => {
    await run(
      makePayload([
        nameAnswer('Dr. John A. Smith Jr.'),
        emailAnswer(),
        phoneAnswer(),
        streetAnswer(),
        cityAnswer(),
        stateAnswer(),
        postalAnswer(),
      ])
    )
    const guest = mockAdd.mock.calls[1][0]
    expect([guest.firstName, guest.lastName]).toEqual(['John', 'Smith'])
    // The invitee keeps the raw name.
    expect(mockAdd.mock.calls[0][0].name).toBe('Dr. John A. Smith Jr.')
  })

  it('CHARACTERIZATION: a single-word name yields firstName "" and lastName = name', async () => {
    // inviteeToGuest uses `parseFullName(name).first ?? name`, but
    // parse-full-name returns '' (never undefined/null) for a missing part,
    // so the `?? name` fallback is dead code.
    await run(
      makePayload([
        nameAnswer('Madonna'),
        emailAnswer(),
        phoneAnswer(),
        streetAnswer(),
        cityAnswer(),
        stateAnswer(),
        postalAnswer(),
      ])
    )
    const guest = mockAdd.mock.calls[1][0]
    expect(guest.firstName).toBe('')
    expect(guest.lastName).toBe('Madonna')
  })

  it('rejects and writes nothing when the payload is invalid', async () => {
    await expect(run({ nope: true })).rejects.toThrow()
    expect(mockCollection).not.toHaveBeenCalled()
    expect(mockAdd).not.toHaveBeenCalled()
  })

  it('does not respond or write a guest when the invitee write fails', async () => {
    mockAdd.mockReset()
    mockAdd.mockRejectedValueOnce(new Error('firestore down'))
    const send = jest.fn()
    await expect(
      ingestFromTypeform(
        { body: payloadWithUnit() } as unknown as Req,
        { send } as unknown as Res
      )
    ).rejects.toThrow('firestore down')
    expect(mockAdd).toHaveBeenCalledTimes(1)
    expect(send).not.toHaveBeenCalled()
  })

  it('leaves an orphan invitee (no response) if the guest write fails', async () => {
    mockAdd.mockReset()
    mockAdd
      .mockResolvedValueOnce({ id: 'invitee-doc-1' })
      .mockRejectedValueOnce(new Error('guest write failed'))
    const send = jest.fn()
    await expect(
      ingestFromTypeform(
        { body: payloadWithUnit() } as unknown as Req,
        { send } as unknown as Res
      )
    ).rejects.toThrow('guest write failed')
    expect(mockAdd).toHaveBeenCalledTimes(2)
    expect(send).not.toHaveBeenCalled()
  })
})
