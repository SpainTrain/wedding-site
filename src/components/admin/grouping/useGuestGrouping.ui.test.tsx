import { GroupHeaderRow, groupRowsByInvitee, sortRowsBySortModel } from '.'

const row = (
  id: string,
  inviteeId: string,
  inviteeName: string,
  lastName = id
) => ({
  id,
  inviteeId,
  inviteeName,
  lastName,
})

const rows = [
  row('a1', 'A', 'Alpha', 'Zed'),
  row('b1', 'B', 'Bravo', 'Mid'),
  row('a2', 'A', 'Alpha', 'Abe'),
  row('u1', 'missing', 'UNKNOWN (ERROR)', 'Nobody'),
]

const header = (r: unknown) => r as GroupHeaderRow

describe('groupRowsByInvitee', () => {
  it('puts a header before each invitee’s guests, in first-appearance order', () => {
    const { displayRows } = groupRowsByInvitee(rows, new Set())
    expect(displayRows.map((r) => r.id)).toEqual([
      'group:A',
      'a1',
      'a2',
      'group:B',
      'b1',
      'group:missing',
      'u1',
    ])
    expect(header(displayRows[0])).toMatchObject({
      isGroupHeader: true,
      groupName: 'Alpha',
      guestCount: 2,
      isCollapsed: false,
    })
  })

  it('drops the guests of collapsed groups but keeps their headers and counts', () => {
    const { displayRows, allGuestRowsInOrder } = groupRowsByInvitee(
      rows,
      new Set(['A'])
    )
    expect(displayRows.map((r) => r.id)).toEqual([
      'group:A',
      'group:B',
      'b1',
      'group:missing',
      'u1',
    ])
    expect(header(displayRows[0])).toMatchObject({
      guestCount: 2,
      isCollapsed: true,
    })
    // export still sees every guest, and never a header row
    expect(allGuestRowsInOrder.map((r) => r.id)).toEqual([
      'a1',
      'a2',
      'b1',
      'u1',
    ])
  })

  it('gives guests of an unknown invitee a group', () => {
    const { displayRows } = groupRowsByInvitee(rows, new Set())
    expect(
      header(displayRows.find((r) => r.id === 'group:missing'))
    ).toMatchObject({ groupName: 'UNKNOWN (ERROR)', guestCount: 1 })
  })

  it('sorts guests within each group, leaving headers in place', () => {
    const { displayRows } = groupRowsByInvitee(rows, new Set(), [
      { field: 'lastName', sort: 'asc' },
    ])
    expect(displayRows.map((r) => r.id).slice(0, 3)).toEqual([
      'group:A',
      'a2', // Abe
      'a1', // Zed
    ])
  })
})

describe('sortRowsBySortModel', () => {
  const data = [
    { id: '1', n: 2 },
    { id: '2', n: undefined },
    { id: '3', n: 1 },
  ]

  it('sorts ascending and descending, with empty values last', () => {
    expect(
      sortRowsBySortModel(data, [{ field: 'n', sort: 'asc' }]).map((r) => r.id)
    ).toEqual(['3', '1', '2'])
    expect(
      sortRowsBySortModel(data, [{ field: 'n', sort: 'desc' }]).map((r) => r.id)
    ).toEqual(['1', '3', '2'])
  })

  it('keeps the original order without a sort model', () => {
    expect(sortRowsBySortModel(data, []).map((r) => r.id)).toEqual([
      '1',
      '2',
      '3',
    ])
  })
})
