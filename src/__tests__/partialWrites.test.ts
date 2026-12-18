/**
 * R2 guard: partial updates must NOT gain defaulted keys.
 *
 * Under zod 3, `.partial()` on a schema with `.default()` fields leaves omitted
 * keys omitted. Under zod 4 defaults are applied inside optional fields, which
 * would write defaults over unrelated fields via `updateDoc`.
 *
 * These tests drive the real hooks in firebase-hooks.ts (with Firebase
 * mocked) and assert exactly what reaches `updateDoc`.
 */
import { updateDoc } from 'firebase/firestore'

import {
  useUpdateGuestTableRecord,
  useUpdateInviteeTableRecord,
} from '../components/admin/firebase-hooks'
import { useSelectGuestFood } from '../components/firebaseHooks'
import { getGuestDoc, getInviteeDoc } from '../firestore'

jest.mock('../config', () => ({ getFirebase: jest.fn(() => ({ db: {} })) }))
jest.mock('react', () => ({
  ...jest.requireActual<typeof import('react')>('react'),
  useCallback: (fn: unknown) => fn,
}))
jest.mock('firebase/firestore', () => ({
  ...jest.requireActual<typeof import('firebase/firestore')>(
    'firebase/firestore'
  ),
  collection: jest.fn(() => ({
    withConverter: (converter: unknown) => ({ converter }),
  })),
  doc: jest.fn((_db: unknown, coll: string, id: string) => ({
    path: `${coll}/${id}`,
    withConverter: (converter: unknown) => ({
      path: `${coll}/${id}`,
      converter,
    }),
  })),
  updateDoc: jest.fn(() => Promise.resolve()),
}))

const updateDocMock = updateDoc as unknown as jest.Mock
const lastWrite = () => {
  const [ref, data] = updateDocMock.mock.calls[0] as [{ path: string }, unknown]
  return { path: ref.path, data }
}

const DEFAULTED_INVITEE_KEYS = [
  'guestCount',
  'saveTheDateSent',
  'invitationSent',
  'overallRsvp',
]
const DEFAULTED_GUEST_KEYS = [
  'vaxRequirementDisposition',
  'dinnerChoice',
  'eventsInvited',
  'eventsAttending',
  'eventsRegretting',
]

beforeEach(() => {
  jest.spyOn(console, 'log').mockImplementation(() => undefined)
  updateDocMock.mockClear()
})
afterEach(() => jest.restoreAllMocks())

describe('admin grid invitee partial update (firebase-hooks.ts)', () => {
  it('writes only the edited key (name)', async () => {
    await useUpdateInviteeTableRecord()('inv1', { name: 'New Name' })
    const { path, data } = lastWrite()
    expect(path).toBe('invitees/inv1')
    expect(data).toStrictEqual({ name: 'New Name' })
    for (const k of DEFAULTED_INVITEE_KEYS) expect(data).not.toHaveProperty(k)
  })

  it('writes only the edited key (saveTheDateSent) and no other defaults', async () => {
    await useUpdateInviteeTableRecord()('inv1', { saveTheDateSent: true })
    expect(lastWrite().data).toStrictEqual({ saveTheDateSent: true })
  })

  it('writes only guestCount when that is edited', async () => {
    await useUpdateInviteeTableRecord()('inv1', { guestCount: 5 })
    expect(lastWrite().data).toStrictEqual({ guestCount: 5 })
  })

  it('drops undefined values before parsing', async () => {
    await useUpdateInviteeTableRecord()('inv1', {
      city: 'Boston',
      unit: undefined,
    })
    expect(lastWrite().data).toStrictEqual({ city: 'Boston' })
  })

  it('rejects unknown keys (strict) and does not write', async () => {
    await expect(
      useUpdateInviteeTableRecord()('inv1', { bogus: 1 } as never)
    ).rejects.toThrow()
    expect(updateDocMock).not.toHaveBeenCalled()
  })
})

describe('admin grid guest partial update (firebase-hooks.ts)', () => {
  it('writes only the edited key (firstName)', async () => {
    await useUpdateGuestTableRecord()('g1', { firstName: 'Ann' })
    const { path, data } = lastWrite()
    expect(path).toBe('guests/g1')
    expect(data).toStrictEqual({ firstName: 'Ann' })
    for (const k of DEFAULTED_GUEST_KEYS) expect(data).not.toHaveProperty(k)
  })

  it('writes only dinnerChoice when that is edited', async () => {
    await useUpdateGuestTableRecord()('g1', { dinnerChoice: 'Seafood' })
    expect(lastWrite().data).toStrictEqual({ dinnerChoice: 'Seafood' })
  })

  it('rejects an invalid enum value', async () => {
    await expect(
      useUpdateGuestTableRecord()('g1', { dinnerChoice: 'Pizza' } as never)
    ).rejects.toThrow()
  })
})

describe('guest-facing writes bypass zod entirely', () => {
  it('useSelectGuestFood writes only dinnerChoice', async () => {
    await useSelectGuestFood()('g1', 'Fowl')
    expect(lastWrite().data).toStrictEqual({ dinnerChoice: 'Fowl' })
  })
})

describe('converter toFirestore with partial data (firestore.ts:42,84)', () => {
  // The converter is only applied by setDoc/addDoc (not updateDoc); the app's
  // addDoc/setDoc callers pass full records, but the contract is still pinned.
  const inviteeConv = (
    getInviteeDoc('x') as unknown as {
      converter: { toFirestore: (d: unknown) => unknown }
    }
  ).converter
  const guestConv = (
    getGuestDoc('x') as unknown as {
      converter: { toFirestore: (d: unknown) => unknown }
    }
  ).converter

  it('invitee: omitted defaulted keys stay omitted', () => {
    const out = inviteeConv.toFirestore({ name: 'A', city: undefined })
    expect(out).toStrictEqual({ name: 'A' })
    for (const k of DEFAULTED_INVITEE_KEYS) expect(out).not.toHaveProperty(k)
  })

  it('guest: omitted defaulted keys stay omitted', () => {
    const out = guestConv.toFirestore({ firstName: 'A' })
    expect(out).toStrictEqual({ firstName: 'A' })
    for (const k of DEFAULTED_GUEST_KEYS) expect(out).not.toHaveProperty(k)
  })
})
