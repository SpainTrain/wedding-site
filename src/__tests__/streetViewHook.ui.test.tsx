/**
 * useGetStreetViewStaticUrl needs a React renderer, so this runs in the jsdom
 * UI project (npm run test:ui). The callable and Firebase config are mocked.
 */
import React from 'react'
import { render, screen, waitFor } from '@testing-library/react'

import { useGetStreetViewStaticUrl } from '../functions'

const LOADING_IMG =
  'https://image.shutterstock.com/image-vector/ui-image-placeholder-wireframes-apps-260nw-1037719204.jpg'

const mockCallable = jest.fn<Promise<unknown>, unknown[]>()
const mockRollbar = { error: jest.fn() }

jest.mock('firebase/functions', () => ({
  getFunctions: () => ({}),
  connectFunctionsEmulator: jest.fn(),
  httpsCallable:
    () =>
    (...args: unknown[]) =>
      mockCallable(...args),
}))
jest.mock('../config', () => ({
  getFirebaseApp: () => ({}),
  isFirebaseEmulatorEnabled: () => false,
}))
jest.mock('@rollbar/react', () => ({
  useRollbar: () => mockRollbar,
}))

const Probe = ({ location }: { location: string }) => (
  <div data-testid="url">{useGetStreetViewStaticUrl(location)}</div>
)

const shownUrl = () => screen.getByTestId('url').textContent

describe('useGetStreetViewStaticUrl', () => {
  const unhandled = jest.fn()
  beforeEach(() => {
    jest.clearAllMocks()
    process.on('unhandledRejection', unhandled)
  })
  afterEach(() => {
    process.removeListener('unhandledRejection', unhandled)
  })

  it('sets the returned URL on success', async () => {
    mockCallable.mockResolvedValue({
      data: { url: 'https://example.test/streetview.jpg' },
    })

    render(<Probe location="Main St" />)

    await waitFor(() =>
      expect(shownUrl()).toBe('https://example.test/streetview.jpg')
    )
    expect(mockCallable).toHaveBeenCalledWith({ location: 'Main St' })
    expect(mockRollbar.error).not.toHaveBeenCalled()
  })

  it('keeps the placeholder and reports when the callable rejects', async () => {
    mockCallable.mockRejectedValue(new Error('internal'))

    render(<Probe location="Main St" />)

    await waitFor(() => expect(mockRollbar.error).toHaveBeenCalledTimes(1))
    // Let any unhandled rejection surface before asserting none happened
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(unhandled).not.toHaveBeenCalled()
    expect(shownUrl()).toBe(LOADING_IMG)
  })

  it('keeps the placeholder when the response shape is invalid', async () => {
    mockCallable.mockResolvedValue({ data: { notUrl: 42 } })

    render(<Probe location="Main St" />)

    await waitFor(() => expect(mockRollbar.error).toHaveBeenCalledTimes(1))
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(unhandled).not.toHaveBeenCalled()
    expect(shownUrl()).toBe(LOADING_IMG)
  })
})
