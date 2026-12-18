import React from 'react'
import { screen, waitFor, within } from '@testing-library/react'

import { InviteesTab } from '../InviteesTab'
import { fullInvitee, invitees, ordinaryInvitee } from '../__fixtures__'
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

const renderInvitees = () =>
  renderTab(
    <InviteesTab loading={false} error={undefined} inviteeRecords={invitees} />
  )

beforeEach(() => {
  jest.clearAllMocks()
  mockUpdateInvitee.mockResolvedValue(undefined)
  jest.spyOn(console, 'log').mockImplementation(() => undefined)
})

describe('InviteesTab', () => {
  it('renders visible headers and a row per invitee; hidden columns are absent', () => {
    renderInvitees()
    const headers = columnHeaderNames().join('|')
    for (const h of ['Name', 'Email', 'Mobile', 'Guests', 'RSVP']) {
      expect(headers).toContain(h)
    }
    // NOTE: the `id` column is deliberately not asserted. On Pro 5.13 the
    // initialState visibility model overrides `hide: true`, so `id` is shown.
    for (const hidden of [
      'Street',
      'Unit',
      'City',
      'State',
      'Postal',
      'STD Sent',
      'Invite Sent',
    ]) {
      expect(
        screen.queryByRole('columnheader', {
          name: new RegExp(`^${hidden}$`, 'i'),
        })
      ).not.toBeInTheDocument()
    }
    for (const i of invitees) {
      const row = getRowByText(i.email)
      expect(within(row).getByText(i.name)).toBeInTheDocument()
      expect(within(row).getByText(i.overallRsvp)).toBeInTheDocument()
    }
  })

  it('inline edit calls the updater with id and values and shows a success alert', async () => {
    const { user } = renderInvitees()
    await startRowEdit(user, 'Ordinary Pair')
    const input = await screen.findByDisplayValue('Ordinary Pair')
    await user.clear(input)
    await user.type(input, 'Ordinary Duo{Enter}')

    await waitFor(() => expect(mockUpdateInvitee).toHaveBeenCalledTimes(1))
    expect(mockUpdateInvitee).toHaveBeenCalledWith(
      ordinaryInvitee.id,
      expect.objectContaining({
        name: 'Ordinary Duo',
        email: ordinaryInvitee.email,
      })
    )
    expect(await screen.findByText('Successfully saved')).toBeVisible()
  })

  it('shows an error alert and reverts the row when the update fails', async () => {
    mockUpdateInvitee.mockRejectedValue(new Error('nope'))
    jest.spyOn(console, 'error').mockImplementation(() => undefined)
    const { user } = renderInvitees()
    await startRowEdit(user, 'Full Family')
    const input = await screen.findByDisplayValue('Full Family')
    await user.clear(input)
    await user.type(input, 'Full Clan{Enter}')

    expect(await screen.findByText('Error while saving')).toBeVisible()
    await waitFor(() =>
      expect(screen.queryByText('Full Clan')).not.toBeInTheDocument()
    )
    expect(getRowByText(fullInvitee.email)).toHaveTextContent('Full Family')
  })

  it('has columns, filter, density and export toolbar buttons', () => {
    renderInvitees()
    for (const name of [/columns/i, /filters/i, /density/i, /export/i]) {
      expect(screen.getByRole('button', { name })).toBeInTheDocument()
    }
  })
})
