/* eslint-disable camelcase -- Typeform webhook payloads are snake_case */
/*
 * Realistic Typeform "form_response" webhook payloads for the
 * "Wedding Guest Info Request" form, as accepted by parseTypeformRes.
 *
 * The real form has 8 questions (name, email, phone, street, unit, city,
 * state, postal). Typeform omits unanswered optional questions from `answers`,
 * so a response with no unit has only 7 answers.
 */

const field = (id: string, type: string, ref: string) => ({ id, type, ref })

export const nameAnswer = (text = 'Jane Q. Public') => ({
  type: 'text',
  text,
  field: field('Gm1aNcqtOyyU', 'short_text', 'name-ref'),
})
export const emailAnswer = (email = 'jane.public@example.com') => ({
  type: 'email',
  email,
  field: field('Zz8Hd2oWqKsA', 'email', 'email-ref'),
})
export const phoneAnswer = (phone_number = '+15555550123') => ({
  type: 'phone_number',
  phone_number,
  field: field('Pq3vLm9TrXyB', 'phone_number', 'phone-ref'),
})
export const textAnswer = (text: string, id: string, ref: string) => ({
  type: 'text',
  text,
  field: field(id, 'short_text', ref),
})

export const streetAnswer = (text = '123 Main St') =>
  textAnswer(text, 'Ab1cDe2fGh3i', 'street-ref')
export const unitAnswer = (text = 'Apt 4B') =>
  textAnswer(text, 'Jk4lMn5oPq6r', 'unit-ref')
export const cityAnswer = (text = 'Springfield') =>
  textAnswer(text, 'St7uVw8xYz9a', 'city-ref')
export const stateAnswer = (text = 'IL') =>
  textAnswer(text, 'Bc0dEf1gHi2j', 'state-ref')
export const postalAnswer = (text = '62701') =>
  textAnswer(text, 'Kl3mNo4pQr5s', 'postal-ref')

export const definitionFields = [
  'Name',
  'Email',
  'Phone',
  'Street',
  'Unit',
  'City',
  'State',
  'Postal',
].map((title, i) => ({
  id: `field-${i}`,
  title,
  type: 'short_text',
  ref: `${title.toLowerCase()}-ref`,
  properties: {},
}))

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const makePayload = (answers: any[]) => ({
  event_id: '01HXYZ0ABCDEF1234567890',
  event_type: 'form_response',
  form_response: {
    form_id: 'aBcDeFgH',
    token: 'f1e2d3c4b5a69788',
    landed_at: '2024-04-01T12:00:00Z',
    submitted_at: '2024-04-01T12:03:21Z',
    definition: {
      id: 'aBcDeFgH',
      title: 'Wedding Guest Info Request',
      fields: definitionFields,
    },
    answers,
  },
})

/* Full 8-answer response (with unit). */
export const payloadWithUnit = () =>
  makePayload([
    nameAnswer(),
    emailAnswer(),
    phoneAnswer(),
    streetAnswer(),
    unitAnswer(),
    cityAnswer(),
    stateAnswer(),
    postalAnswer(),
  ])

/* 7-answer response (unit skipped). */
export const payloadWithoutUnit = () =>
  makePayload([
    nameAnswer(),
    emailAnswer(),
    phoneAnswer(),
    streetAnswer(),
    cityAnswer(),
    stateAnswer(),
    postalAnswer(),
  ])
