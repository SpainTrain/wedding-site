import { parseFullName } from 'parse-full-name'

/*
 * Pins the behaviour of parse-full-name that ingestGuestFromTypeform relies on
 * (it only uses .first and .last). Written as a dependency-upgrade canary.
 */
const parts = (name: string) => {
  const r = parseFullName(name)
  return {
    first: r.first,
    middle: r.middle,
    last: r.last,
    title: r.title,
    suffix: r.suffix,
  }
}

describe('parse-full-name', () => {
  it.each([
    ['Jane Doe', 'Jane', '', 'Doe'],
    ['Mary Jane Smith', 'Mary', 'Jane', 'Smith'],
    ['Jane Q. Public', 'Jane', 'Q.', 'Public'],
    ['Smith, John', 'John', '', 'Smith'],
    ["Mary-Kate O'Brien", 'Mary-Kate', '', "O'Brien"],
    ['Ludwig van Beethoven', 'Ludwig', '', 'van Beethoven'],
    ['Juan de la Cruz', 'Juan', '', 'de la Cruz'],
    ['JOHN SMITH', 'John', '', 'Smith'],
  ])('%s -> first=%s middle=%s last=%s', (input, first, middle, last) => {
    const r = parts(input)
    expect([r.first, r.middle, r.last]).toEqual([first, middle, last])
  })

  it('extracts title and suffix', () => {
    expect(parts('Dr. John A. Smith Jr.')).toEqual({
      first: 'John',
      middle: 'A.',
      last: 'Smith',
      title: 'Dr.',
      suffix: 'Jr.',
    })
  })

  it('treats a single word as the last name, with empty-string first', () => {
    const r = parts('Madonna')
    expect(r.first).toBe('')
    expect(r.last).toBe('Madonna')
  })

  it('returns empty strings (never undefined/null) for missing parts', () => {
    const r = parseFullName('Jane Doe')
    expect(r.middle).toBe('')
    expect(r.title).toBe('')
    expect(r.suffix).toBe('')
  })

  it('does not split couples: "John and Jane Smith" -> first "John and Jane"', () => {
    const r = parts('John and Jane Smith')
    expect(r.first).toBe('John and Jane')
    expect(r.last).toBe('Smith')
  })

  it('reports multiple titles as an error and mangles first name', () => {
    const r = parseFullName('Mr. & Mrs. Smith')
    expect(r.error).toEqual(['Error: 2 titles found'])
    expect(r.first).toBe('&')
    expect(r.last).toBe('Smith')
  })

  it('reports empty input through .error', () => {
    const r = parseFullName('')
    expect(r.error).toEqual(['Error: No input'])
    expect(r.first).toBe('')
    expect(r.last).toBe('')
  })

  it('collapses repeated inner whitespace oddly (middle becomes a space)', () => {
    const r = parseFullName('  Jane   Doe  ')
    expect(r.first).toBe('Jane')
    expect(r.last).toBe('Doe')
    expect(r.middle).toBe(' ')
  })

  it('has a stable result key set', () => {
    expect(Object.keys(parseFullName('Jane Doe')).sort()).toEqual(
      ['error', 'first', 'last', 'middle', 'nick', 'suffix', 'title'].sort()
    )
  })
})
