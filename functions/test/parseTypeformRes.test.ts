import { ZodError } from 'zod'

import { parseTypeformRes } from '../src/parseTypeformRes'
import { InviteeRecordData } from '../src/schemas'
import {
  cityAnswer,
  emailAnswer,
  makePayload,
  nameAnswer,
  payloadWithUnit,
  payloadWithoutUnit,
  phoneAnswer,
  postalAnswer,
  stateAnswer,
  streetAnswer,
  unitAnswer,
} from './fixtures/typeform'

describe('parseTypeformRes', () => {
  it('maps an 8-answer response (with unit) to an invitee record', () => {
    expect(parseTypeformRes(payloadWithUnit())).toEqual({
      name: 'Jane Q. Public',
      addressee: 'Jane Q. Public',
      email: 'jane.public@example.com',
      mobile: '+15555550123',
      street: '123 Main St',
      unit: 'Apt 4B',
      city: 'Springfield',
      state: 'IL',
      postal: '62701',
      invitationSent: false,
      saveTheDateSent: false,
      guestCount: 2,
      overallRsvp: 'No Response',
    })
  })

  it('maps a 7-answer response (no unit) and omits the unit key entirely', () => {
    const rec = parseTypeformRes(payloadWithoutUnit())
    expect(rec).toEqual({
      name: 'Jane Q. Public',
      addressee: 'Jane Q. Public',
      email: 'jane.public@example.com',
      mobile: '+15555550123',
      street: '123 Main St',
      city: 'Springfield',
      state: 'IL',
      postal: '62701',
      invitationSent: false,
      saveTheDateSent: false,
      guestCount: 2,
      overallRsvp: 'No Response',
    })
    // Firestore rejects explicit `undefined` values, so the key must be absent.
    expect(Object.keys(rec)).not.toContain('unit')
  })

  it('output always satisfies InviteeRecordData', () => {
    for (const p of [payloadWithUnit(), payloadWithoutUnit()]) {
      const rec = parseTypeformRes(p)
      expect(InviteeRecordData.parse(rec)).toEqual(rec)
    }
  })

  it('uses the answer position, not the field ref, to decide meaning', () => {
    const p = payloadWithUnit()
    p.form_response.answers[3].field.ref = 'totally-different'
    expect(parseTypeformRes(p).street).toBe('123 Main St')
  })

  it('ignores extra top-level and unknown keys (zod strips)', () => {
    const p = { ...payloadWithUnit(), extra: 1 }
    expect(parseTypeformRes(p).name).toBe('Jane Q. Public')
  })

  it('preserves whitespace and unicode in answers (no trimming)', () => {
    const p = makePayload([
      nameAnswer('  Zoë  Müller-Åberg '),
      emailAnswer(),
      phoneAnswer(),
      streetAnswer(),
      cityAnswer(),
      stateAnswer(),
      postalAnswer(),
    ])
    expect(parseTypeformRes(p).name).toBe('  Zoë  Müller-Åberg ')
  })

  describe('rejections', () => {
    const expectZodError = (input: unknown) => {
      try {
        parseTypeformRes(input)
      } catch (e) {
        expect(e).toBeInstanceOf(ZodError)
        return e as ZodError
      }
      throw new Error('expected throw')
    }

    it.each([
      ['undefined', undefined],
      ['null', null],
      ['string', 'hello'],
      ['empty object', {}],
    ])('throws ZodError for %s', (_l, input) => {
      expectZodError(input)
    })

    it('rejects a different event_type', () => {
      const p = { ...payloadWithUnit(), event_type: 'form_started' }
      const err = expectZodError(p)
      expect(err.issues[0].path).toEqual(['event_type'])
    })

    it('rejects a different form title', () => {
      const p = payloadWithUnit()
      p.form_response.definition.title = 'Some Other Form'
      const err = expectZodError(p)
      expect(err.issues[0].path).toEqual([
        'form_response',
        'definition',
        'title',
      ])
    })

    it('rejects an invalid email answer', () => {
      const p = makePayload([
        nameAnswer(),
        emailAnswer('nope'),
        phoneAnswer(),
        streetAnswer(),
        cityAnswer(),
        stateAnswer(),
        postalAnswer(),
      ])
      expectZodError(p)
    })

    it('rejects answers in the wrong order', () => {
      const p = makePayload([
        emailAnswer(),
        nameAnswer(),
        phoneAnswer(),
        streetAnswer(),
        cityAnswer(),
        stateAnswer(),
        postalAnswer(),
      ])
      expectZodError(p)
    })

    it('rejects too few answers (6)', () => {
      const p = makePayload([
        nameAnswer(),
        emailAnswer(),
        phoneAnswer(),
        streetAnswer(),
        cityAnswer(),
        stateAnswer(),
      ])
      expectZodError(p)
    })

    it('rejects too many answers (9)', () => {
      const p = makePayload([
        nameAnswer(),
        emailAnswer(),
        phoneAnswer(),
        streetAnswer(),
        unitAnswer(),
        cityAnswer(),
        stateAnswer(),
        postalAnswer(),
        unitAnswer('extra'),
      ])
      expectZodError(p)
    })

    it('reports a union failure when no answers shape matches', () => {
      const p = makePayload([nameAnswer()])
      const err = expectZodError(p)
      const issue = err.issues.find((i) => i.path.join('.').endsWith('answers'))
      expect(issue).toBeDefined()
      // v3 reports a single invalid_union issue; v4 reshapes this.
      expect(issue?.code).toBe('invalid_union')
    })

    it('rejects a missing required top-level field', () => {
      const p = payloadWithUnit() as Record<string, unknown>
      delete p.event_id
      const err = expectZodError(p)
      expect(err.issues[0].path).toEqual(['event_id'])
      expect(err.issues[0].message).toBe(
        'Invalid input: expected string, received undefined',
      )
    })

    it('accepts non-empty definition field properties (z.object({}) strips them)', () => {
      const p = payloadWithUnit()
      ;(
        p.form_response.definition.fields[0] as Record<string, unknown>
      ).properties = { description: 'x' }
      expect(() => parseTypeformRes(p)).not.toThrow()
    })
  })
})
