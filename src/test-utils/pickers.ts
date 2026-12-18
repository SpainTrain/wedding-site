import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

/**
 * Type a date (and optionally time) into a date picker found by its label.
 * `text` is typed exactly as the user would, e.g. '09/15/2022' or
 * '09/10/2022 05:30 PM'.
 *
 * This is the ONE place that knows how the picker's text input works. The
 * picker implementation changes between x-date-pickers majors (a single masked
 * <input> in 5.x, a group of editable sections in 6+), so a major bump should
 * only need this helper to change.
 */
export const typeIntoPicker = async (
  user: ReturnType<typeof userEvent.setup>,
  label: string | RegExp,
  text: string
) => {
  // x-date-pickers 8: a labelled group of editable sections (spinbuttons).
  // Focus the first section; typing then advances section by section.
  const group = screen.getByRole('group', { name: label })
  await user.click(within(group).getAllByRole('spinbutton')[0])
  await user.keyboard(text)
}
