import { sendSignInLinkToEmail } from 'firebase/auth'

import { AppUser, Claims } from '../auth/authSchemas'
import { useEmailSignInLink } from '../auth/guestLoginHooks'

jest.mock('../config', () => ({
  getFirebase: jest.fn(() => ({ auth: { currentUser: null } })),
}))
jest.mock('firebase/auth', () => ({
  ...jest.requireActual<typeof import('firebase/auth')>('firebase/auth'),
  sendSignInLinkToEmail: jest.fn(),
}))
jest.mock('next/router', () => ({
  useRouter: () => ({ push: jest.fn(() => Promise.resolve(true)) }),
}))
jest.mock('@rollbar/react', () => ({
  useRollbar: () => ({ info: jest.fn(), error: jest.fn() }),
}))
const setters: jest.Mock[] = []
jest.mock('react', () => ({
  ...jest.requireActual<typeof import('react')>('react'),
  useState: (init: unknown) => {
    const set = jest.fn()
    setters.push(set)
    return [init, set]
  },
  useEffect: jest.fn(),
}))

describe('AppUser / Claims', () => {
  const base = { id: 'u', email: 'a@b.co', token: 't', claims: {} }

  it('accepts a minimal user', () => {
    expect(AppUser.parse(base)).toStrictEqual(base)
  })
  it('accepts full user with admin claim, photoURL', () => {
    const u = {
      ...base,
      mobile: '1',
      displayName: 'A',
      photoURL: 'https://x.test/a.png',
      claims: { admin: true },
    }
    expect(AppUser.parse(u)).toStrictEqual(u)
  })
  it('rejects bad email', () => {
    expect(AppUser.safeParse({ ...base, email: 'nope' }).success).toBe(false)
  })
  it('rejects bad photoURL', () => {
    expect(AppUser.safeParse({ ...base, photoURL: 'not a url' }).success).toBe(
      false
    )
  })
  it('rejects non-boolean admin claim', () => {
    expect(Claims.safeParse({ admin: 'yes' }).success).toBe(false)
  })
  it('strips unknown keys', () => {
    expect(AppUser.parse({ ...base, extra: 1 })).not.toHaveProperty('extra')
  })
})

describe('EmailSignInError defaults via useEmailSignInLink', () => {
  beforeEach(() => {
    setters.length = 0
    ;(globalThis as unknown as { window: unknown }).window = {
      location: { protocol: 'https:', host: 'example.test' },
      localStorage: { setItem: jest.fn() },
    }
  })
  afterEach(() => {
    delete (globalThis as unknown as { window?: unknown }).window
  })

  const run = async (rejection: unknown) => {
    ;(sendSignInLinkToEmail as jest.Mock).mockRejectedValueOnce(rejection)
    const { emailSignInLink } = useEmailSignInLink()
    await emailSignInLink('a@b.co')
    // setters: [isEmailSent, error]
    return setters[1]
  }

  it('fills code and message defaults from an empty error object', async () => {
    const setError = await run({})
    expect(setError).toHaveBeenCalledWith({
      code: 'Error',
      message: 'Unknown error occurred.',
    })
  })

  it('keeps provided code/message', async () => {
    const setError = await run({ code: 'auth/x', message: 'boom' })
    expect(setError).toHaveBeenCalledWith({ code: 'auth/x', message: 'boom' })
  })

  it('defaults the code when only message is present (Error instance)', async () => {
    const setError = await run(new Error('plain'))
    expect(setError).toHaveBeenCalledWith({ code: 'Error', message: 'plain' })
  })

  it('sets isEmailSent on success', async () => {
    ;(sendSignInLinkToEmail as jest.Mock).mockResolvedValueOnce(undefined)
    const { emailSignInLink } = useEmailSignInLink()
    await emailSignInLink('a@b.co')
    expect(setters[0]).toHaveBeenCalledWith(true)
  })
})
