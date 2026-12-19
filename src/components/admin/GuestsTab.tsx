import { z } from 'zod'
import { keyBy, identity, countBy, isEmpty, map, omit, pick } from 'lodash'
import React, { useCallback, useMemo, useState } from 'react'

import {
  GridActionsCellItem,
  GridColDef,
  GridColumnVisibilityModel,
  GridRowParams,
  GridSortModel,
  GridToolbarColumnsButton,
  GridToolbarContainer,
  GridToolbarDensitySelector,
  GridToolbarExport,
  GridToolbarFilterButton,
  useGridApiRef,
} from '@mui/x-data-grid'
import { Alert, Box } from '@mui/material'
import {
  AddCircleOutlineOutlined as AddIcon,
  Delete as DeleteIcon,
  Login as LoginIcon,
} from '@mui/icons-material'

import {
  FoodDisposition,
  GuestRecord,
  InviteeRecord,
  VaxReqDisposition,
} from '../../../functions/src/schemas'

import { ClientDataGrid } from './ClientDataGrid'
import { AdminAlert, useAdminAlert } from './AdminAlert'
import { useUpdateGuestTableRecord } from './firebase-hooks'
import {
  columnsEditableFields,
  useProcessRowUpdate,
} from './useProcessRowUpdate'
import { AddGuestDialog, useAddGuestDialog } from './AddGuestFormDialog'
import {
  ConfirmRemoveGuestDialog,
  useConfirmRemoveGuestDialog,
} from './ConfirmRemoveGuestDialog'
import {
  GridToolbarGroupingSelector,
  useGridGroupingSelector,
} from './GridToolbarGroupingSelector'
import {
  GROUP_HEADER_CLASS,
  GroupableRow,
  GroupHeaderCell,
  GroupHeaderRow,
  isGroupHeaderRow,
  UNKNOWN_INVITEE_NAME,
  useGuestGrouping,
  withGroupHeaderSpan,
} from './grouping'

type InviteeRecordType = z.infer<typeof InviteeRecord>
// Schema is only referenced via `typeof` in a type position.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
const GuestGridRow = GuestRecord.extend({
  inviteeName: InviteeRecord.shape.name,
  inviteeRsvp: InviteeRecord.shape.overallRsvp,
})
type GuestGridRowType = z.infer<typeof GuestGridRow>
type GuestGridRowOrHeader = GuestGridRowType | GroupHeaderRow

declare module '@mui/x-data-grid' {
  interface ToolbarPropsOverrides {
    /** When set, CSV export / print uses exactly these row ids (grouped mode) */
    exportRowIds?: ReadonlyArray<string>
  }
}

const CustomToolbar = ({
  exportRowIds,
}: {
  exportRowIds?: ReadonlyArray<string>
}) => {
  const exportOptions =
    exportRowIds === undefined
      ? {}
      : { getRowsToExport: () => [...exportRowIds] }
  return (
    <GridToolbarContainer>
      <GridToolbarColumnsButton />
      <GridToolbarFilterButton />
      <GridToolbarDensitySelector />
      <GridToolbarExport
        csvOptions={exportOptions}
        printOptions={exportOptions}
      />
      <GridToolbarGroupingSelector />
    </GridToolbarContainer>
  )
}

interface GuestsTabProps {
  guestRecords: ReadonlyArray<z.infer<typeof GuestRecord>>
  inviteeRecords: ReadonlyArray<InviteeRecordType>
  loading: boolean
  error: string | void
}

export const GuestsTab = ({
  loading,
  error,
  guestRecords,
  inviteeRecords,
}: GuestsTabProps) => {
  // AdminAlert
  const { alertData, setAlertData, handleCloseAlert } = useAdminAlert()

  // GridToolbarGroupingSelector
  const {
    GridGroupingContextProvider,
    selectedGridGrouping,
    setSelectedGridGrouping,
  } = useGridGroupingSelector()

  // Firebase update hook
  const updateGuestTableRecord = useUpdateGuestTableRecord()

  // Constant lookup invitee dictionary (and helpers)
  const inviteesById = useMemo(
    () => keyBy(inviteeRecords, 'id'),
    [inviteeRecords]
  )

  // Create grid rows with derived columns
  const guestGridRows: ReadonlyArray<GuestGridRowType> = useMemo(
    () =>
      map(guestRecords, (g) => ({
        ...g,
        inviteeName: inviteesById[g.inviteeId]?.name ?? UNKNOWN_INVITEE_NAME,
        inviteeRsvp: inviteesById[g.inviteeId]?.overallRsvp ?? 'No Response',
      })),
    [guestRecords, inviteesById]
  )

  const inviteeGuestCount = useMemo(
    () => countBy(guestRecords, 'inviteeId'),
    [guestRecords]
  )
  const getGuestCountForInvitee = useCallback(
    (id: string): number => inviteeGuestCount[id] ?? 0,
    [inviteeGuestCount]
  )
  const getGuestMaxForInvitee = useCallback(
    (id: string) => inviteesById[id]?.guestCount ?? 0,
    [inviteesById]
  )
  const inviteeHasMaxGuests = useCallback(
    (id: string): boolean =>
      getGuestCountForInvitee(id) >= getGuestMaxForInvitee(id),
    [getGuestCountForInvitee, getGuestMaxForInvitee]
  )

  const isGuestAlsoInvitee = useCallback(
    (guest: z.infer<typeof GuestRecord>) =>
      guest.email === inviteesById[guest.inviteeId]?.email,
    [inviteesById]
  )

  // Add guest to invitee dialog
  const {
    handleAddGuestDialogClose,
    handleAddGuestDialogOpen,
    inviteeForAddGuestDialog,
    isAddGuestDialogOpen,
  } = useAddGuestDialog()

  // Confirmation dialog for Remove Guest action
  const {
    guestForConfirmRemove,
    handleConfirmRemoveGuestDialogClose,
    handleConfirmRemoveGuestDialogOpen,
    isConfirmRemoveGuestDialogOpen,
  } = useConfirmRemoveGuestDialog()

  // Grouping (replaces the Pro-only tree data)
  const [sortModel, setSortModel] = useState<GridSortModel>([])
  const grouping = useGuestGrouping<GuestGridRowType & GroupableRow>({
    rows: guestGridRows,
    mode: selectedGridGrouping,
    sortModel,
  })

  // Column visibility: the user's choices, plus what grouping forces
  const [userColumnVisibility, setUserColumnVisibility] =
    useState<GridColumnVisibilityModel>({ id: false })
  const columnVisibilityModel = useMemo(
    () => ({ ...userColumnVisibility, ...grouping.columnVisibilityModel }),
    [userColumnVisibility, grouping.columnVisibilityModel]
  )
  const handleColumnVisibilityModelChange = useCallback(
    (model: GridColumnVisibilityModel) => {
      // keep the invitee column's own state while grouping hides it
      setUserColumnVisibility(
        grouping.isGrouped
          ? {
              ...omit(model, 'inviteeName'),
              ...pick(userColumnVisibility, 'inviteeName'),
            }
          : model
      )
    },
    [grouping.isGrouped, userColumnVisibility]
  )

  // __HANDLERS__
  const handleAddGuest = useCallback(
    (invitee: typeof inviteeForAddGuestDialog) => () => {
      handleAddGuestDialogOpen(invitee)
    },
    [handleAddGuestDialogOpen]
  )

  const handleRemoveGuest = useCallback(
    (guestToRemove: typeof guestForConfirmRemove) => () => {
      handleConfirmRemoveGuestDialogOpen(guestToRemove)
    },
    [handleConfirmRemoveGuestDialogOpen]
  )

  // COLUMN DEFS
  const guestColumns: GridColDef<GuestGridRowOrHeader>[] = useMemo(
    () => [
      { field: 'id' },
      {
        field: 'firstName',
        headerName: 'First Name',
        width: 120,
        editable: true,
      },
      {
        field: 'lastName',
        headerName: 'Last Name',
        width: 150,
        editable: true,
      },
      { field: 'email', headerName: 'Email', width: 200, editable: true },
      { field: 'mobile', headerName: 'Mobile', width: 130, editable: true },
      {
        field: 'inviteeName',
        headerName: 'Invitee',
        width: 200,
      },
      {
        field: 'inviteeRsvp',
        headerName: 'Overall RSVP',
        width: 150,
      },
      {
        field: 'vaxRequirementDisposition',
        type: 'singleSelect',
        valueOptions: VaxReqDisposition.options,
        headerName: 'Vax Req',
        width: 100,
        editable: true,
      },
      {
        field: 'dinnerChoice',
        type: 'singleSelect',
        valueOptions: FoodDisposition.options,
        headerName: 'Dinner',
        width: 100,
        editable: true,
      },
      {
        field: 'actions',
        type: 'actions',
        width: 80,
        getActions: (params: GridRowParams<GuestGridRowOrHeader>) =>
          isEmpty(params.row) || isGroupHeaderRow(params.row)
            ? []
            : isGuestAlsoInvitee(params.row)
              ? [
                  <GridActionsCellItem
                    key="add"
                    icon={
                      <AddIcon
                        color={
                          inviteeHasMaxGuests(params.row.inviteeId)
                            ? 'disabled'
                            : 'success'
                        }
                      />
                    }
                    label="Add Guest"
                    onClick={handleAddGuest({
                      inviteeId: params.row.inviteeId,
                      inviteeName: params.row.inviteeName,
                    })}
                    disabled={inviteeHasMaxGuests(params.row.inviteeId)}
                  />,
                  <GridActionsCellItem
                    key="loginAsGuest"
                    icon={<LoginIcon />}
                    label="View As Guest"
                    onClick={() => {
                      window.open(`/admin/guest/${params.id}`, '_blank')
                    }}
                  />,
                ]
              : [
                  <GridActionsCellItem
                    key="delete"
                    icon={<DeleteIcon color="error" />}
                    label="Remove Guest"
                    onClick={handleRemoveGuest({
                      guestId: params.id as string,
                      guestFirstName: params.row.firstName,
                      guestLastName: params.row.lastName,
                    })}
                  />,
                  <GridActionsCellItem
                    key="loginAsGuest"
                    icon={<LoginIcon />}
                    label="View As Guest"
                    onClick={() => {
                      window.open(`/admin/guest/${params.id}`, '_blank')
                    }}
                  />,
                ],
      },
    ],
    [handleAddGuest, handleRemoveGuest, inviteeHasMaxGuests, isGuestAlsoInvitee]
  )

  // Group header rows span the whole row, starting at the first visible column
  const guestColumnsWithGroupHeader = useMemo(() => {
    const visible = guestColumns.filter(
      (c) => columnVisibilityModel[c.field] !== false
    )
    return guestColumns.map((c) =>
      grouping.isGrouped && c.field === visible[0]?.field
        ? withGroupHeaderSpan(c, visible.length, (row) => (
            <GroupHeaderCell row={row} onToggle={grouping.toggleGroup} />
          ))
        : c
    )
  }, [
    guestColumns,
    columnVisibilityModel,
    grouping.isGrouped,
    grouping.toggleGroup,
  ])

  const apiRef = useGridApiRef()
  const editableFields = useMemo(
    () => columnsEditableFields(guestColumns),
    [guestColumns]
  )
  const { processRowUpdate, onProcessRowUpdateError } = useProcessRowUpdate({
    apiRef,
    setAlertData,
    editableFields,
    parser: identity,
    updater: updateGuestTableRecord,
  })

  return (
    <GridGroupingContextProvider
      value={{ selectedGridGrouping, setSelectedGridGrouping }}
    >
      <Box
        sx={{
          height: '87vh',
          [`& .${GROUP_HEADER_CLASS}`]: { bgcolor: 'action.hover' },
        }}
      >
        {error ? <Alert severity="error">{error}</Alert> : null}
        <ClientDataGrid
          apiRef={apiRef}
          loading={loading}
          density="compact"
          editMode="row"
          rows={grouping.rows}
          columns={guestColumnsWithGroupHeader}
          showToolbar
          slots={{ toolbar: CustomToolbar }}
          slotProps={{ toolbar: { exportRowIds: grouping.exportRowIds } }}
          pageSizeOptions={[25, 50, 100]}
          initialState={{ pagination: { paginationModel: { pageSize: 100 } } }}
          columnVisibilityModel={columnVisibilityModel}
          onColumnVisibilityModelChange={handleColumnVisibilityModelChange}
          sortingMode={grouping.isGrouped ? 'server' : 'client'}
          sortModel={sortModel}
          onSortModelChange={setSortModel}
          isCellEditable={(params) => !isGroupHeaderRow(params.row)}
          getRowClassName={grouping.getRowClassName}
          processRowUpdate={processRowUpdate}
          onProcessRowUpdateError={onProcessRowUpdateError}
        />
        <AdminAlert adminAlertData={alertData} onClose={handleCloseAlert} />
      </Box>
      <AddGuestDialog
        onClose={handleAddGuestDialogClose}
        open={isAddGuestDialogOpen}
        invitee={inviteeForAddGuestDialog}
      />
      <ConfirmRemoveGuestDialog
        onClose={handleConfirmRemoveGuestDialogClose}
        open={isConfirmRemoveGuestDialogOpen}
        guestToRemove={guestForConfirmRemove}
      />
    </GridGroupingContextProvider>
  )
}
