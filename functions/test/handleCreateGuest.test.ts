const mockGet = jest.fn()
const mockWhere = jest.fn(() => ({ get: mockGet }))
const mockCollection = jest.fn(() => ({ where: mockWhere }))

jest.mock('firebase-admin/app', () => ({ initializeApp: jest.fn() }))
jest.mock('firebase-admin/firestore', () => ({
  getFirestore: () => ({ collection: mockCollection }),
  // Model arrayUnion as a set-union so idempotency can be asserted.
  FieldValue: {
    arrayUnion: (...els: string[]) => ({ __arrayUnion: els }),
  },
}))

import { handleCreateGuest } from '../src/handleCreateGuest'

type Ev = Parameters<typeof handleCreateGuest>[0]

const makeEvent = (update: jest.Mock, id = 'guest-1') =>
  ({ data: { id, ref: { update } }, params: { guestId: id } }) as unknown as Ev

beforeEach(() => {
  jest.clearAllMocks()
  jest.spyOn(console, 'log').mockImplementation(() => undefined)
})

describe('handleCreateGuest (onDocumentCreated handler)', () => {
  it('queries events with allGuestsInvited == true and unions their ids onto the guest', async () => {
    mockGet.mockResolvedValue({ docs: [{ id: 'e1' }, { id: 'e2' }] })
    const update = jest.fn().mockResolvedValue(undefined)

    await handleCreateGuest(makeEvent(update))

    expect(mockCollection).toHaveBeenCalledWith('events')
    expect(mockWhere).toHaveBeenCalledWith('allGuestsInvited', '==', true)
    expect(update).toHaveBeenCalledTimes(1)
    expect(update).toHaveBeenCalledWith({
      eventsInvited: { __arrayUnion: ['e1', 'e2'] },
    })
  })

  it('is idempotent: a redelivered event issues the identical set-union update', async () => {
    mockGet.mockResolvedValue({ docs: [{ id: 'e1' }] })
    const update = jest.fn().mockResolvedValue(undefined)

    await handleCreateGuest(makeEvent(update))
    await handleCreateGuest(makeEvent(update))

    expect(update).toHaveBeenCalledTimes(2)
    expect(update.mock.calls[1]).toEqual(update.mock.calls[0])
  })

  it('does not create or overwrite anything: only update() on the guest ref', async () => {
    mockGet.mockResolvedValue({ docs: [] })
    const update = jest.fn().mockResolvedValue(undefined)
    await handleCreateGuest(makeEvent(update))
    expect(update).toHaveBeenCalledWith({
      eventsInvited: { __arrayUnion: [] },
    })
  })

  it('returns without touching Firestore when the event has no snapshot', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => undefined)
    await handleCreateGuest({ data: undefined, params: { guestId: 'x' } } as Ev)
    expect(mockCollection).not.toHaveBeenCalled()
  })
})
