import React from 'react'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

const mockPush = jest.fn()
const mockRollbarError = jest.fn()
const mockSignInWithPopup = jest.fn<Promise<unknown>, unknown[]>()

jest.mock('next/router', () => ({
  useRouter: () => ({ push: mockPush }),
}))
jest.mock('@rollbar/react', () => ({
  useRollbar: () => ({ error: mockRollbarError }),
}))
jest.mock('../../config', () => ({
  getFirebase: () => ({ auth: { fake: 'auth' } }),
}))
jest.mock('firebase/auth', () => ({
  GoogleAuthProvider: jest.fn(),
  signInWithPopup: (...args: unknown[]): Promise<unknown> =>
    mockSignInWithPopup(...args),
}))

import { GoogleAuthProvider } from 'firebase/auth'
import { SignInScreen } from './SignInScreen'

const renderScreen = () =>
  render(<SignInScreen heading="Admin Login" signInSuccessUrl="/admin" />)

const clickButton = () =>
  userEvent.click(screen.getByRole('button', { name: /sign in with google/i }))

describe('SignInScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockPush.mockResolvedValue(true)
  })

  it('renders the heading and button', () => {
    renderScreen()
    expect(screen.getByText('Admin Login')).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Sign in with Google' })
    ).toBeEnabled()
  })

  it('signs in with a Google popup and navigates on success', async () => {
    mockSignInWithPopup.mockResolvedValue({})
    renderScreen()
    await clickButton()

    await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/admin'))
    expect(mockSignInWithPopup).toHaveBeenCalledTimes(1)
    const [auth, provider] = mockSignInWithPopup.mock.calls[0]
    expect(auth).toEqual({ fake: 'auth' })
    expect(provider).toBeInstanceOf(GoogleAuthProvider)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it.each(['auth/popup-closed-by-user', 'auth/cancelled-popup-request'])(
    'ignores %s silently',
    async (code) => {
      mockSignInWithPopup.mockRejectedValue({ code })
      renderScreen()
      await clickButton()

      await waitFor(() =>
        expect(
          screen.getByRole('button', { name: /sign in with google/i })
        ).toBeEnabled()
      )
      expect(screen.queryByRole('alert')).not.toBeInTheDocument()
      expect(mockRollbarError).not.toHaveBeenCalled()
      expect(mockPush).not.toHaveBeenCalled()
    }
  )

  it('shows an alert and reports other errors', async () => {
    mockSignInWithPopup.mockRejectedValue({
      code: 'auth/network-request-failed',
    })
    renderScreen()
    await clickButton()

    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(mockRollbarError).toHaveBeenCalledTimes(1)
    expect(mockPush).not.toHaveBeenCalled()
  })

  it('disables the button while the popup is pending', async () => {
    let resolve: (v: unknown) => void = () => undefined
    mockSignInWithPopup.mockReturnValue(
      new Promise((r) => {
        resolve = r
      })
    )
    renderScreen()
    await clickButton()

    expect(
      screen.getByRole('button', { name: /sign in with google/i })
    ).toBeDisabled()

    resolve({})
    await waitFor(() => expect(mockPush).toHaveBeenCalled())
    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: /sign in with google/i })
      ).toBeEnabled()
    )
  })
})
