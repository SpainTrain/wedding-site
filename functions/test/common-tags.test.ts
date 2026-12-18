import { oneLine, stripIndents } from 'common-tags'

/*
 * Pins the common-tags behaviour the Next.js app depends on
 * (pages/admin/index.tsx uses stripIndents; pages/guest/login.tsx uses
 * oneLine). functions/ also declares common-tags as a dependency.
 */
describe('common-tags', () => {
  it('stripIndents removes leading indentation of every line (admin fsErrToString shape)', () => {
    const err = {
      name: 'FirebaseError',
      code: 'permission-denied',
      message: 'nope',
    }
    const out = stripIndents`
    ${err.name}
    ${err.code}
    ${err.message}`
    expect(out).toBe('FirebaseError\npermission-denied\nnope')
  })

  it('stripIndents trims leading/trailing blank lines and keeps no indentation on nested lines', () => {
    expect(stripIndents`
        a
          b
        c
    `).toBe('a\nb\nc')
  })

  it('oneLine collapses a multi-line sentence to a single line (login page copy)', () => {
    expect(oneLine`
                Your Wedding Guest account is your main point of access for all
                things related to Mike & Holly's wedding!`).toBe(
      "Your Wedding Guest account is your main point of access for all things related to Mike & Holly's wedding!"
    )
  })

  it('oneLine interpolates values and trims', () => {
    const who = 'Jane'
    expect(oneLine`
      Hello ${who},
      welcome.
    `).toBe('Hello Jane, welcome.')
  })

  it('stripIndents handles non-string substitutions via toString', () => {
    expect(stripIndents`
      n=${42}
      ok=${true}`).toBe('n=42\nok=true')
  })
})
