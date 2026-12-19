import type { NextRouter } from 'next/router'

import { useAdminTabQsNav, useGuestTabQsNav } from '../components/useTabQsNav'

// Minimal hook harness: useState/useEffect/useCallback run inline.
jest.mock('react', () => ({
  ...jest.requireActual<typeof import('react')>('react'),
  useState: (init: unknown) => [init, jest.fn()],
  useEffect: jest.fn(),
  useCallback: (fn: unknown) => fn,
}))

const router = (tab: unknown, extra: Record<string, unknown> = {}) =>
  ({
    query: { tab, ...extra },
    push: jest.fn(() => Promise.resolve(true)),
  }) as unknown as NextRouter

describe('useAdminTabQsNav', () => {
  it.each([
    [undefined, 'Invitees'],
    ['Guests', 'Guests'],
    ['Events', 'Events'],
    ['Addressees', 'Addressees'],
  ])('tab=%p -> %p', (tab, expected) => {
    expect(useAdminTabQsNav(router(tab)).navState).toBe(expected)
  })

  it('exposes tab options in order', () => {
    expect(useAdminTabQsNav(router(undefined)).tabs).toStrictEqual([
      'Invitees',
      'Addressees',
      'Guests',
      'Events',
    ])
  })

  it.each([
    ['bogus'],
    ['Overview'],
    [['Guests']],
    [['Guests', 'Events']],
    [''],
    [null],
    [5],
  ])('invalid/array tab %p throws (current behavior)', (tab) => {
    expect(() => useAdminTabQsNav(router(tab))).toThrow()
  })

  it('navigateToTab pushes only the tab query', () => {
    const r = router(undefined, { other: 'x' })
    useAdminTabQsNav(r).navigateToTab('Events')
    expect(r.push).toHaveBeenCalledWith({ query: { tab: 'Events' } })
  })
})

describe('useGuestTabQsNav', () => {
  it.each([
    [undefined, 'Overview'],
    ['Itinerary', 'Itinerary'],
    ['My Guests', 'My Guests'],
  ])('tab=%p -> %p', (tab, expected) => {
    expect(useGuestTabQsNav(router(tab)).navState).toBe(expected)
  })

  it('exposes tab options in order', () => {
    expect(useGuestTabQsNav(router(undefined)).tabs).toStrictEqual([
      'Overview',
      'Itinerary',
      'My Guests',
    ])
  })

  it.each([['Guests'], [['Itinerary']], [''], [null]])(
    'invalid/array tab %p throws (current behavior)',
    (tab) => {
      expect(() => useGuestTabQsNav(router(tab))).toThrow()
    }
  )

  it('navigateToTab preserves other query params', () => {
    const r = router('Overview', { other: 'x' })
    useGuestTabQsNav(r).navigateToTab('Itinerary')
    expect(r.push).toHaveBeenCalledWith({
      query: { tab: 'Itinerary', other: 'x' },
    })
  })
})
