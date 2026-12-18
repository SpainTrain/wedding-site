import React from 'react'
import { screen, waitFor, within } from '@testing-library/react'

import { AddresseesTab } from '../AddresseesTab'
import { invitees, ordinaryInvitee } from '../__fixtures__'
import {
  columnHeaderNames,
  getRowByText,
  renderTab,
  startRowEdit,
} from './gridHelpers'

const mockUpdateInvitee = jest.fn()
jest.mock('../firebase-hooks', () => ({
  useUpdateInviteeTableRecord: () => mockUpdateInvitee,
}))

const renderAddressees = () =>
  renderTab(
    <AddresseesTab
      loading={false}
      error={undefined}
      inviteeRecords={invitees}
    />
  )

beforeEach(() => {
  jest.clearAllMocks()
  mockUpdateInvitee.mockResolvedValue(undefined)
  jest.spyOn(console, 'log').mockImplementation(() => undefined)
})

describe('AddresseesTab', () => {
  it('renders headers and a row per invitee; the id column is absent', () => {
    renderAddressees()
    const headers = columnHeaderNames().join('|')
    for (const h of ['Name', 'Addressee', 'STD Sent']) {
      expect(headers).toContain(h)
    }
    expect(
      screen.queryByRole('columnheader', { name: /^id$/i })
    ).not.toBeInTheDocument()
    for (const i of invitees) {
      const row = getRowByText(i.addressee)
      expect(within(row).getByText(i.name)).toBeInTheDocument()
    }
  })

  it('inline edit calls the updater with id and values and shows a success alert', async () => {
    const { user } = renderAddressees()
    await startRowEdit(user, ordinaryInvitee.addressee)
    const input = await screen.findByDisplayValue(ordinaryInvitee.addressee)
    await user.clear(input)
    await user.type(input, 'Mr. and Mrs. Ordinary{Enter}')

    await waitFor(() => expect(mockUpdateInvitee).toHaveBeenCalledTimes(1))
    expect(mockUpdateInvitee).toHaveBeenCalledWith(
      ordinaryInvitee.id,
      expect.objectContaining({
        name: ordinaryInvitee.name,
        addressee: 'Mr. and Mrs. Ordinary',
      })
    )
    expect(await screen.findByText('Successfully saved')).toBeVisible()
  })

  it('shows an error alert and reverts the row when the update fails', async () => {
    mockUpdateInvitee.mockRejectedValue(new Error('nope'))
    jest.spyOn(console, 'error').mockImplementation(() => undefined)
    const { user } = renderAddressees()
    await startRowEdit(user, ordinaryInvitee.addressee)
    const input = await screen.findByDisplayValue(ordinaryInvitee.addressee)
    await user.clear(input)
    await user.type(input, 'Changed{Enter}')

    expect(await screen.findByText('Error while saving')).toBeVisible()
    await waitFor(() =>
      expect(screen.queryByText('Changed')).not.toBeInTheDocument()
    )
    expect(screen.getByText(ordinaryInvitee.addressee)).toBeInTheDocument()
  })

  it('has columns, filter, density and export toolbar buttons', () => {
    renderAddressees()
    for (const name of [/columns/i, /filters/i, /density/i, /export/i]) {
      expect(screen.getByRole('button', { name })).toBeInTheDocument()
    }
  })
})
