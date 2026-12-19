import { AppUser } from '../auth/authSchemas'

// Characterization of zod 3.17.9 `.email()` / `.url()` acceptance, which must
// not change (stored emails like josé@... must still sign in)
const base = { id: 'u', token: 't', claims: {} }
describe('AppUser email/photoURL acceptance', () => {
  it.each([
    ['josé@example.com', true],
    ['"quoted"@example.com', true],
    ['user@localhost', false],
    ['name@example.c', false],
    ['trailing.@example.com', false],
    ["o'brien@example.com", true],
    ['first.last+tag@sub.example.co.uk', true],
    ['UPPER@EXAMPLE.COM', true],
  ])('email %s -> %s', (email, ok) => {
    expect(AppUser.safeParse({ ...base, email }).success).toBe(ok)
  })
  it.each([
    ['https://example.com/a.png', true],
    ['http://localhost:3000', true],
    ['mailto:a@example.com', true],
    ['example.com', false],
    [
      'https://firebasestorage.googleapis.com/v0/b/x/o/a%20b.png?alt=media',
      true,
    ],
  ])('photoURL %s -> %s', (photoURL, ok) => {
    expect(
      AppUser.safeParse({ ...base, email: 'a@example.com', photoURL }).success
    ).toBe(ok)
  })
})
