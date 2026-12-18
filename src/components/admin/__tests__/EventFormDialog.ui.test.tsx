import React from 'react'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { EventFormDialog } from '../EventFormDialog'
import { typeIntoPicker } from '../../../test-utils/pickers'

const mockCreateEvent = jest.fn()
jest.mock('../firebase-hooks', () => ({
  useCreateEventTableRecord: () => mockCreateEvent,
  useUpdateEventTableRecord: () => jest.fn(),
  useUploadEventImage: () => jest.fn(),
}))

describe('EventFormDialog date pickers', () => {
  it('accepts typed start and end date/times and submits them', async () => {
    const user = userEvent.setup()
    const setAlert = jest.fn()
    mockCreateEvent.mockResolvedValue(undefined)
    jest.spyOn(console, 'log').mockImplementation(() => undefined)

    render(<EventFormDialog open onClose={jest.fn()} setAlert={setAlert} />)

    await user.type(screen.getByLabelText(/event name/i), 'Welcome Dinner')
    await user.type(screen.getByLabelText(/^description/i), 'Dinner for all')
    await user.type(screen.getByLabelText(/event location name/i), 'The Lodge')
    await user.type(screen.getByLabelText(/^street/i), '1 Resort Dr')
    await user.type(screen.getByLabelText(/^city/i), 'Wintergreen')
    await user.type(screen.getByLabelText(/^state/i), 'VA')
    await user.type(screen.getByLabelText(/^postal/i), '22967')

    await typeIntoPicker(user, /start date\/time/i, '09/10/2022 05:30 PM')
    await typeIntoPicker(user, /end date\/time/i, '09/10/2022 09:45 PM')
    await user.click(screen.getByRole('button', { name: 'Create' }))

    await waitFor(() => expect(mockCreateEvent).toHaveBeenCalledTimes(1))
    expect(mockCreateEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Welcome Dinner',
        startDateTime: new Date(2022, 8, 10, 17, 30),
        endDateTime: new Date(2022, 8, 10, 21, 45),
      })
    )
    expect(setAlert).toHaveBeenCalledWith(
      expect.objectContaining({ severity: 'success' })
    )
  })
})
