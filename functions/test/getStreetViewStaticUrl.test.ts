import * as crypto from 'crypto'
import { ZodError } from 'zod'

// base64 of 16 bytes 0xfb 0xff.. chosen so the web-safe form differs
const SIGNING_SECRET_WEBSAFE = '-_-_-_-_-_-_-_-_-_-_-w=='
const API_KEY = 'TEST_API_KEY'

jest.mock('firebase-functions/params', () => ({
  defineSecret: (name: string) => ({
    value: () =>
      ({
        GOOGLE_API_KEY: 'TEST_API_KEY',
        GOOGLE_SIGNING_SECRET: '-_-_-_-_-_-_-_-_-_-_-w==',
      })[name],
  }),
}))

import { getStreetViewStaticUrl as handler } from '../src/getStreetViewStaticUrl'

// v2 callables receive a CallableRequest; the payload is request.data.
type Data = Parameters<typeof handler>[0]['data']
const getStreetViewStaticUrl = (data: unknown) =>
  handler({ data: data as Data } as Parameters<typeof handler>[0])

const expectedSignature = (pathAndQuery: string) => {
  const key = Buffer.from(
    SIGNING_SECRET_WEBSAFE.replace(/-/g, '+').replace(/_/g, '/'),
    'base64'
  )
  return crypto
    .createHmac('sha1', key)
    .update(pathAndQuery)
    .digest('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
}

describe('getStreetViewStaticUrl', () => {
  it('builds the unsigned URL with fixed params and URL-encoded location', () => {
    const { url } = getStreetViewStaticUrl({
      location: '1600 Pennsylvania Ave NW, DC',
    })
    const u = new URL(url)
    expect(u.origin + u.pathname).toBe(
      'https://maps.googleapis.com/maps/api/streetview'
    )
    expect(u.searchParams.get('size')).toBe('400x400')
    expect(u.searchParams.get('location')).toBe('1600 Pennsylvania Ave NW, DC')
    expect(u.searchParams.get('fov')).toBe('80')
    expect(u.searchParams.get('heading')).toBe('70')
    expect(u.searchParams.get('pitch')).toBe('0')
    expect(u.searchParams.get('key')).toBe(API_KEY)
    expect(url).toContain('location=1600%20Pennsylvania%20Ave%20NW%2C%20DC&')
  })

  it('appends a signature that is HMAC-SHA1 of path+query with the base64-decoded secret, web-safe encoded', () => {
    const { url } = getStreetViewStaticUrl({ location: 'Aspen, CO' })
    const [unsigned, signature] = url.split('&signature=')
    const pathAndQuery = unsigned.replace('https://maps.googleapis.com', '')
    expect(signature).toBe(expectedSignature(pathAndQuery))
    expect(signature).not.toMatch(/[+/]/)
  })

  it('pins an exact output (regression vector)', () => {
    expect(getStreetViewStaticUrl({ location: 'Aspen, CO' }).url).toBe(
      'https://maps.googleapis.com/maps/api/streetview?size=400x400&location=Aspen%2C%20CO&fov=80&heading=70&pitch=0&key=TEST_API_KEY&signature=' +
        expectedSignature(
          '/maps/api/streetview?size=400x400&location=Aspen%2C%20CO&fov=80&heading=70&pitch=0&key=TEST_API_KEY'
        )
    )
  })

  it('is deterministic and location-sensitive', () => {
    const a = getStreetViewStaticUrl({ location: 'A' }).url
    expect(getStreetViewStaticUrl({ location: 'A' }).url).toBe(a)
    expect(getStreetViewStaticUrl({ location: 'B' }).url).not.toBe(a)
  })

  it('encodes characters that would break the query', () => {
    const { url } = getStreetViewStaticUrl({ location: 'a&b=c#d' })
    expect(new URL(url).searchParams.get('location')).toBe('a&b=c#d')
  })

  it('throws ZodError when location is missing or not a string', () => {
    expect(() => getStreetViewStaticUrl({} as never)).toThrow(ZodError)
    expect(() => getStreetViewStaticUrl({ location: 5 } as never)).toThrow(
      ZodError
    )
  })
})
