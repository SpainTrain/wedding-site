import '@testing-library/jest-dom'
import { TextDecoder, TextEncoder } from 'util'

// jsdom lacks these; MUI X (and its dependencies) use them at import time
Object.assign(globalThis, { TextDecoder, TextEncoder })

// src/config.ts parses these at import time (via src/index.ts). Fake values.
process.env.NEXT_PUBLIC_FIREBASE_USE_EMULATOR = 'false'
process.env.NEXT_PUBLIC_FIREBASE_API_KEY = 'fake-api-key-for-tests'
process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN = 'demo.firebaseapp.com'
process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID = 'demo-wedding-site'
process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET = 'demo.appspot.com'
process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID = '000000000000'
process.env.NEXT_PUBLIC_FIREBASE_APP_ID = '1:000000000000:web:0000000000000000'
process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID = 'G-FAKE000000'

// jsdom does no layout. Give every element a fixed size so the data grid
// (which measures its container) has room to render rows and columns.
const WIDTH = 1600
const HEIGHT = 900
for (const [prop, value] of [
  ['clientWidth', WIDTH],
  ['clientHeight', HEIGHT],
  ['offsetWidth', WIDTH],
  ['offsetHeight', HEIGHT],
] as const) {
  Object.defineProperty(HTMLElement.prototype, prop, {
    configurable: true,
    get: () => value,
  })
}
HTMLElement.prototype.getBoundingClientRect = () =>
  ({
    width: WIDTH,
    height: HEIGHT,
    top: 0,
    left: 0,
    right: WIDTH,
    bottom: HEIGHT,
    x: 0,
    y: 0,
    toJSON: () => ({}),
  } as DOMRect)

class ResizeObserverMock {
  constructor(private cb: ResizeObserverCallback) {}
  observe(target: Element) {
    this.cb(
      [
        {
          target,
          contentRect: { width: WIDTH, height: HEIGHT },
        } as unknown as ResizeObserverEntry,
      ],
      this as unknown as ResizeObserver
    )
  }
  unobserve() {
    return undefined
  }
  disconnect() {
    return undefined
  }
}
window.ResizeObserver = ResizeObserverMock as unknown as typeof ResizeObserver

// Pretend to be a desktop with a mouse so date pickers render the typeable
// desktop variant instead of the read-only mobile dialog.
window.matchMedia = (query: string) =>
  ({
    matches: query.includes('pointer: fine') || query.includes('hover: hover'),
    media: query,
    onchange: null,
    addListener: () => undefined,
    removeListener: () => undefined,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    dispatchEvent: () => false,
  } as MediaQueryList)

window.scrollTo = () => undefined

// jsdom's selector engine (nwsapi) throws on some selectors in emotion's
// injected stylesheets when computing styles. Fall back to an empty style
// declaration rather than crashing the grid's resize detection.
const realGetComputedStyle = window.getComputedStyle.bind(window)
window.getComputedStyle = ((el: Element, pseudo?: string | null) => {
  try {
    return realGetComputedStyle(el, pseudo)
  } catch {
    return new Proxy({} as CSSStyleDeclaration, {
      get: (_target, prop) =>
        prop === 'getPropertyValue' ? () => '' : prop === 'position' ? '' : '',
    })
  }
}) as typeof window.getComputedStyle

// Quiet the (expected) MUI X Pro trial-license banner, and noisy act()
// warnings.
const realConsoleError = console.error.bind(console)
console.error = (...args: unknown[]) => {
  const msg = typeof args[0] === 'string' ? args[0] : ''
  if (msg.includes('MUI X')) {
    return
  }
  // Grid, form and picker libraries update state asynchronously (debounced
  // edits, layout effects); these warnings are noise for what we assert.
  if (msg.includes('not wrapped in act')) {
    return
  }
  realConsoleError(...args)
}
