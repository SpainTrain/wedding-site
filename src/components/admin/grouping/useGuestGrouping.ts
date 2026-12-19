import { useCallback, useMemo, useState } from 'react'
import type {
  GridColDef,
  GridSortModel,
  GridValidRowModel,
} from '@mui/x-data-grid'

/**
 * App-side replacement for the Pro-only DataGrid `treeData` feature.
 *
 * The free DataGrid has no row grouping, so "group by invitee" is built from
 * synthetic header rows: one per invitee, placed before that invitee's guests.
 * Collapsing a group removes its guests from the rows given to the grid.
 */

export type GuestGroupingMode = 'Ungrouped' | 'ByInvitee'

export const UNKNOWN_INVITEE_NAME = 'UNKNOWN (ERROR)'

export const GROUP_HEADER_CLASS = 'guest-group-header'

export interface GroupableRow {
  id: string
  inviteeId: string
  inviteeName: string
}

export interface GroupHeaderRow {
  id: string
  isGroupHeader: true
  /** The invitee id: the key used by `collapsed` and `toggleGroup` */
  groupKey: string
  groupName: string
  /** Number of guests in the group, whether or not they are shown */
  guestCount: number
  isCollapsed: boolean
}

export const isGroupHeaderRow = (row: unknown): row is GroupHeaderRow =>
  typeof row === 'object' &&
  row !== null &&
  (row as { isGroupHeader?: unknown }).isGroupHeader === true

const groupHeaderId = (groupKey: string) => `group:${groupKey}`

const compareValues = (a: unknown, b: unknown): number => {
  if (a === b) return 0
  // empty values sort last, whatever the direction (like the grid does)
  if (a === undefined || a === null || a === '') return 1
  if (b === undefined || b === null || b === '') return -1
  if (typeof a === 'number' && typeof b === 'number') return a - b
  // eslint-disable-next-line @typescript-eslint/no-base-to-string -- values are grid cell primitives
  return String(a).localeCompare(String(b), undefined, { numeric: true })
}

/** Sort `rows` by the (single) column in `sortModel`; stable. */
export const sortRowsBySortModel = <T>(
  rows: ReadonlyArray<T>,
  sortModel: GridSortModel
): T[] => {
  const [item] = sortModel
  if (item === undefined || item.sort === null || item.sort === undefined) {
    return [...rows]
  }
  const direction = item.sort === 'desc' ? -1 : 1
  return rows
    .map((row, index) => ({ row, index }))
    .sort((a, b) => {
      const av = (a.row as Record<string, unknown>)[item.field]
      const bv = (b.row as Record<string, unknown>)[item.field]
      const empty = (v: unknown) => v === undefined || v === null || v === ''
      const cmp =
        empty(av) || empty(bv)
          ? compareValues(av, bv)
          : direction * compareValues(av, bv)
      return cmp !== 0 ? cmp : a.index - b.index
    })
    .map(({ row }) => row)
}

export interface GroupedRows<T extends GroupableRow> {
  /** Header rows and the guests of expanded groups, in display order */
  displayRows: Array<T | GroupHeaderRow>
  /** Every guest row in display order, whether or not its group is expanded */
  allGuestRowsInOrder: T[]
}

/**
 * Pure grouping: guests are grouped by `inviteeId` (guests of an unknown
 * invitee get their own "UNKNOWN (ERROR)" group), groups appear in the order
 * their first guest appears, and guests within a group follow `sortModel`.
 */
export const groupRowsByInvitee = <T extends GroupableRow>(
  rows: ReadonlyArray<T>,
  collapsed: ReadonlySet<string>,
  sortModel: GridSortModel = []
): GroupedRows<T> => {
  const groups = new Map<string, T[]>()
  for (const row of rows) {
    const members = groups.get(row.inviteeId)
    if (members === undefined) {
      groups.set(row.inviteeId, [row])
    } else {
      members.push(row)
    }
  }

  const displayRows: Array<T | GroupHeaderRow> = []
  const allGuestRowsInOrder: T[] = []
  groups.forEach((members, groupKey) => {
    const sorted = sortRowsBySortModel(members, sortModel)
    const isCollapsed = collapsed.has(groupKey)
    displayRows.push({
      id: groupHeaderId(groupKey),
      isGroupHeader: true,
      groupKey,
      groupName: members[0].inviteeName,
      guestCount: members.length,
      isCollapsed,
    })
    if (!isCollapsed) {
      displayRows.push(...sorted)
    }
    allGuestRowsInOrder.push(...sorted)
  })
  return { displayRows, allGuestRowsInOrder }
}

interface UseGuestGroupingProps<T extends GroupableRow> {
  rows: ReadonlyArray<T>
  mode: GuestGroupingMode
  /**
   * While grouped the grid's own sorting is switched to `server` mode (the
   * grid must not move header rows away from their guests), and this hook
   * sorts guests within each group instead.
   */
  sortModel?: GridSortModel
}

export const useGuestGrouping = <T extends GroupableRow>({
  rows,
  mode,
  sortModel = [],
}: UseGuestGroupingProps<T>) => {
  // Groups start collapsed (like the tree data it replaces), so track the
  // ones the user has opened.
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(
    () => new Set<string>()
  )

  const isGrouped = mode === 'ByInvitee'

  const collapsed = useMemo(() => {
    const result = new Set<string>()
    for (const row of rows) {
      if (!expanded.has(row.inviteeId)) {
        result.add(row.inviteeId)
      }
    }
    return result as ReadonlySet<string>
  }, [rows, expanded])

  const toggleGroup = useCallback((groupKey: string) => {
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(groupKey)) {
        next.delete(groupKey)
      } else {
        next.add(groupKey)
      }
      return next
    })
  }, [])

  const grouped = useMemo(
    () =>
      isGrouped ? groupRowsByInvitee(rows, collapsed, sortModel) : undefined,
    [isGrouped, rows, collapsed, sortModel]
  )

  const getRowClassName = useCallback(
    (params: { row: unknown }) =>
      isGroupHeaderRow(params.row) ? GROUP_HEADER_CLASS : '',
    []
  )

  // The invitee is the group header, so its column is redundant when grouped.
  const columnVisibilityModel = useMemo<Record<string, boolean>>(
    () =>
      isGrouped
        ? { inviteeName: false }
        : // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-assertion -- needed: `{}` would infer `{ inviteeName?: undefined }`
          ({} as Record<string, boolean>),
    [isGrouped]
  )

  return {
    isGrouped,
    rows: grouped?.displayRows ?? (rows as ReadonlyArray<T | GroupHeaderRow>),
    /** Ids of guest rows (never header rows) for CSV export, or undefined to use the grid's own */
    exportRowIds: grouped?.allGuestRowsInOrder.map((r) => r.id),
    getRowClassName,
    columnVisibilityModel,
    collapsed,
    toggleGroup,
  }
}

/**
 * Make `column` (the first visible one) span every visible column on group
 * header rows, rendering `renderHeader` there; other rows render as before.
 */
export const withGroupHeaderSpan = <R extends GridValidRowModel>(
  column: GridColDef<R>,
  visibleColumnCount: number,
  renderHeader: (row: GroupHeaderRow) => React.ReactNode
): GridColDef<R> => ({
  ...column,
  colSpan: (_value, row) => (isGroupHeaderRow(row) ? visibleColumnCount : 1),
  renderCell: (params) => {
    if (isGroupHeaderRow(params.row)) {
      return renderHeader(params.row)
    }
    return column.renderCell !== undefined
      ? column.renderCell(params)
      : ((params.formattedValue ?? params.value) as React.ReactNode)
  },
})
