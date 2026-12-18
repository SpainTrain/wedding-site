import React from 'react'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { BookLodgingCard } from '../BookLodgingCard'
import { typeIntoPicker } from '../../../test-utils/pickers'

const mockBookLodging = jest.fn()
jest.mock('../firebaseHooks', () => ({
  useBookLodging: () => mockBookLodging,
}))

describe('BookLodgingCard date pickers', () => {
  it('accepts typed check-in and check-out dates and submits them', async () => {
    const user = userEvent.setup()
    mockBookLodging.mockResolvedValue(undefined)
    jest.spyOn(console, 'log').mockImplementation(() => undefined)

    render(<BookLodgingCard inviteeId="inv-ordinary" />)

    await typeIntoPicker(user, /check-in date/i, '09/15/2022')
    await typeIntoPicker(user, /check-out date/i, '09/18/2022')
    await user.click(screen.getByRole('button', { name: 'Book' }))

    await waitFor(() => expect(mockBookLodging).toHaveBeenCalledTimes(1))
    expect(mockBookLodging).toHaveBeenCalledWith(
      'inv-ordinary',
      expect.objectContaining({
        startDate: new Date(2022, 8, 15),
        endDate: new Date(2022, 8, 18),
      })
    )
  })
})
