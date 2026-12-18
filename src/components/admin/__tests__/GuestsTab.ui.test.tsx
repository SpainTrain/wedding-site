import React from 'react'
import { screen, waitFor, within } from '@testing-library/react'

import { GuestsTab } from '../GuestsTab'
import {
  fullPlusOne,
  fullSelf,
  guests,
  invitees,
  ordinaryKid,
  ordinaryPlusOne,
  ordinarySelf,
  orphanGuest,
} from '../__fixtures__'
import {
  columnHeaderNames,
  expandGroup,
  getGroupRow,
  getRowAction,
  getRowByText,
  queryRowByText,
  renderTab,
  selectGrouping,
  startRowEdit,
  toggleGroup,
} from './gridHelpers'

const mockUpdateGuest = jest.fn()
const mockRemoveGuest = jest.fn()
jest.mock('../firebase-hooks', () => ({
  useUpdateGuestTableRecord: () => mockUpdateGuest,
  useRemoveGuestRecord: () => mockRemoveGuest,
}))
jest.mock('../../firebaseHooks', () => ({
  useAddGuestRecordToInvitee: () => jest.fn(),
}))

const renderGuests = () =>
  renderTab(
    <GuestsTab
      loading={false}
      error={undefined}
      guestRecords={guests}
      inviteeRecords={invitees}
    />
  )

beforeEach(() => {
  jest.clearAllMocks()
  mockUpdateGuest.mockResolvedValue(undefined)
  jest.spyOn(console, 'log').mockImplementation(() => undefined)
})

describe('GuestsTab', () => {
  describe('1. rendering', () => {
    it('renders headers and a row per guest, and hides the id column', () => {
      renderGuests()
      const headers = columnHeaderNames().join('|')
      for (const h of [
        'First Name',
        'Last Name',
        'Email',
        'Mobile',
        'Invitee',
        'Overall RSVP',
        'Vax Req',
        'Dinner',
      ]) {
        expect(headers).toContain(h)
      }
      expect(
        screen.queryByRole('columnheader', { name: /^id$/i })
      ).not.toBeInTheDocument()

      for (const g of guests) {
        expect(screen.getByText(g.email)).toBeInTheDocument()
      }
      const fullRow = getRowByText(fullPlusOne.email)
      expect(within(fullRow).getByText('Fred')).toBeInTheDocument()
      expect(within(fullRow).getByText('Full Family')).toBeInTheDocument()
      expect(within(fullRow).getByText('Attending')).toBeInTheDocument()
    })

    it('labels guests with an unknown invitee as UNKNOWN (ERROR)', () => {
      renderGuests()
      const row = getRowByText(orphanGuest.email)
      expect(within(row).getByText('UNKNOWN (ERROR)')).toBeInTheDocument()
      expect(within(row).getByText('No Response')).toBeInTheDocument()
    })
  })

  describe('2. inline edit', () => {
    it('calls the updater with id and values and shows a success alert', async () => {
      const { user } = renderGuests()
      await startRowEdit(user, 'Fred')
      const input = await screen.findByDisplayValue('Fred')
      await user.clear(input)
      await user.type(input, 'Freddie{Enter}')

      await waitFor(() => expect(mockUpdateGuest).toHaveBeenCalledTimes(1))
      expect(mockUpdateGuest).toHaveBeenCalledWith(
        fullPlusOne.id,
        expect.objectContaining({
          firstName: 'Freddie',
          lastName: 'Full',
          email: fullPlusOne.email,
        })
      )
      expect(await screen.findByText('Successfully saved')).toBeVisible()
      expect(screen.getByText('Freddie')).toBeInTheDocument()
    })

    it('shows an error alert and reverts the row when the update fails', async () => {
      mockUpdateGuest.mockRejectedValue(new Error('nope'))
      jest.spyOn(console, 'error').mockImplementation(() => undefined)
      const { user } = renderGuests()
      await startRowEdit(user, 'Fred')
      const input = await screen.findByDisplayValue('Fred')
      await user.clear(input)
      await user.type(input, 'Freddie{Enter}')

      expect(await screen.findByText('Error while saving')).toBeVisible()
      await waitFor(() =>
        expect(screen.queryByText('Freddie')).not.toBeInTheDocument()
      )
      expect(screen.getByText('Fred')).toBeInTheDocument()
    })
  })

  describe('3. grouping', () => {
    it('groups guests under their invitee and hides the invitee column', async () => {
      const { user } = renderGuests()
      await selectGrouping(user, 'Group By Invitee')

      // one group per invitee that has guests, with counts
      expect(getGroupRow('Full Family')).toHaveTextContent('(2)')
      expect(getGroupRow('Ordinary Pair')).toHaveTextContent('(3)')
      expect(getGroupRow('UNKNOWN (ERROR)')).toHaveTextContent('(1)')
      // an invitee with no guests has no group
      expect(screen.queryByText(/Empty Household/)).not.toBeInTheDocument()

      // the per-row invitee column is gone
      expect(
        screen.queryByRole('columnheader', { name: /^Invitee$/ })
      ).not.toBeInTheDocument()

      await expandGroup(user, 'Full Family')
      for (const g of [fullSelf, fullPlusOne]) {
        expect(screen.getByText(g.email)).toBeInTheDocument()
      }
      // other groups remain collapsed until opened
      expect(screen.queryByText(ordinaryKid.email)).not.toBeInTheDocument()

      await expandGroup(user, 'Ordinary Pair')
      for (const g of [ordinarySelf, ordinaryPlusOne, ordinaryKid]) {
        expect(screen.getByText(g.email)).toBeInTheDocument()
      }
      await expandGroup(user, 'UNKNOWN (ERROR)')
      expect(screen.getByText(orphanGuest.email)).toBeInTheDocument()
    })

    it('collapsing a group hides its children, and Ungrouped restores the flat list', async () => {
      const { user } = renderGuests()
      await selectGrouping(user, 'Group By Invitee')
      await expandGroup(user, 'Ordinary Pair')
      expect(screen.getByText(ordinaryKid.email)).toBeInTheDocument()

      await toggleGroup(user, 'Ordinary Pair')
      await waitFor(() =>
        expect(screen.queryByText(ordinaryKid.email)).not.toBeInTheDocument()
      )
      expect(screen.getByText('Ordinary Pair', { exact: false })).toBeVisible()

      await selectGrouping(user, 'Ungrouped')
      for (const g of guests) {
        expect(await screen.findByText(g.email)).toBeInTheDocument()
      }
      expect(queryRowByText(/^Ordinary Pair \(\d+\)$/)).toBeNull()
      expect(
        screen.getByRole('columnheader', { name: /^Invitee$/ })
      ).toBeInTheDocument()
    })
  })

  describe('4. row actions', () => {
    it('disables Add Guest when the invitee is at max guests', () => {
      renderGuests()
      const row = getRowByText(fullSelf.email)
      expect(getRowAction(row, 'Add Guest')).toBeDisabled()
    })

    it('enables Add Guest when the invitee has room', () => {
      renderGuests()
      const row = getRowByText(ordinarySelf.email)
      expect(getRowAction(row, 'Add Guest')).toBeEnabled()
    })

    it('Remove Guest opens the confirm dialog and confirming removes', async () => {
      mockRemoveGuest.mockResolvedValue(undefined)
      const { user } = renderGuests()
      const row = getRowByText(fullPlusOne.email)
      await user.click(getRowAction(row, 'Remove Guest'))
      const dialog = await screen.findByRole('dialog')
      expect(
        within(dialog).getByText(/remove guest Fred Full/i)
      ).toBeInTheDocument()
      await user.click(within(dialog).getByRole('button', { name: 'REMOVE' }))
      await waitFor(() =>
        expect(mockRemoveGuest).toHaveBeenCalledWith(fullPlusOne.id)
      )
    })

    it('View As Guest opens the guest page in a new tab', async () => {
      const open = jest.spyOn(window, 'open').mockImplementation(() => null)
      const { user } = renderGuests()
      const row = getRowByText(fullPlusOne.email)
      await user.click(getRowAction(row, 'View As Guest'))
      expect(open).toHaveBeenCalledWith(
        `/admin/guest/${fullPlusOne.id}`,
        '_blank'
      )
    })
  })

  describe('5. toolbar', () => {
    it('has columns, filter, density, export and grouping buttons', () => {
      renderGuests()
      for (const name of [/columns/i, /filters/i, /density/i, /export/i]) {
        expect(screen.getByRole('button', { name })).toBeInTheDocument()
      }
      expect(
        screen.getByRole('button', { name: /grouping/i })
      ).toBeInTheDocument()
    })
  })
})
