import React from 'react'
import { escapeRegExp } from 'lodash'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

/**
 * Helpers shared by the admin grid UI tests. Everything here should work
 * against any DataGrid implementation. The ONLY grid-flavor-specific knowledge
 * is isolated in `getGroupRow`, `toggleGroup` and `rowsWithin` below.
 */

export const renderTab = (ui: React.ReactElement) => {
  const user = userEvent.setup()
  return { user, ...render(ui) }
}

/** The grid row (role=row) that contains the given text anywhere in it. */
export const getRowByText = (text: string | RegExp) => {
  const cell = screen.getByText(text)
  const row = cell.closest('[role="row"]')
  if (row === null) {
    throw new Error(`No grid row contains ${String(text)}`)
  }
  return row as HTMLElement
}

export const queryRowByText = (text: string | RegExp) =>
  screen.queryByText(text)?.closest('[role="row"]') ?? null

/**
 * Visible column header titles. Compare titles exactly (rather than querying
 * by accessible name, which differs between grid versions and so can silently
 * match nothing).
 */
export const columnHeaderNames = () =>
  screen.getAllByRole('columnheader').map((h) => (h.textContent ?? '').trim())

// ---- Pro-vs-MIT isolation --------------------------------------------------
// Pro tree data renders a group as an auto-generated row whose grouping cell
// holds "<Name> (<count>)" and an expand/collapse button labelled "See
// children" / "Hide children". The MIT replacement renders synthetic header
// rows with the same visible text and button labels, so tests locate groups
// by their visible name only.

/** The group/header row for an invitee name, e.g. "Full Family". */
export const getGroupRow = (inviteeName: string) =>
  getRowByText(new RegExp(`^${escapeRegExp(inviteeName)}( \\(\\d+\\))?$`))

export const isGroupExpanded = (inviteeName: string) =>
  within(getGroupRow(inviteeName)).queryByRole('button', {
    name: /hide children/i,
  }) !== null

export const toggleGroup = async (
  user: ReturnType<typeof userEvent.setup>,
  inviteeName: string
) => {
  const row = getGroupRow(inviteeName)
  await user.click(
    within(row).getByRole('button', { name: /(see|hide) children/i })
  )
}

export const expandGroup = async (
  user: ReturnType<typeof userEvent.setup>,
  inviteeName: string
) => {
  if (!isGroupExpanded(inviteeName)) {
    await toggleGroup(user, inviteeName)
  }
}

/** Switch GuestsTab to "Group By Invitee" via the toolbar menu. */
export const selectGrouping = async (
  user: ReturnType<typeof userEvent.setup>,
  label: 'Ungrouped' | 'Group By Invitee'
) => {
  await user.click(screen.getByRole('button', { name: /grouping/i }))
  await user.click(await screen.findByRole('menuitem', { name: label }))
}

/** Enter row edit mode on the row containing `rowText` by double-clicking it. */
export const startRowEdit = async (
  user: ReturnType<typeof userEvent.setup>,
  cellText: string
) => {
  await user.dblClick(screen.getByText(cellText))
}

/**
 * A row action (GridActionsCellItem) by its label. The grid renders these as
 * icon buttons inside a `role=menu` cell, so match on aria-label rather than
 * role.
 */
export const getRowAction = (row: HTMLElement, label: string) =>
  within(row).getByLabelText(label)
