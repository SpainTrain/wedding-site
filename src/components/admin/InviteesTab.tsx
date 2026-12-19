import { z } from 'zod'
import { identity } from 'lodash'
import React from 'react'

import {
  GridColDef,
  GridToolbarColumnsButton,
  GridToolbarContainer,
  GridToolbarDensitySelector,
  GridToolbarExport,
  GridToolbarFilterButton,
  useGridApiRef,
} from '@mui/x-data-grid'
import { Alert, Box } from '@mui/material'

import {
  InviteeRecord,
  OverallRsvpDisposition,
} from '../../../functions/src/schemas'
import { ClientDataGrid } from './ClientDataGrid'
import { AdminAlert, useAdminAlert } from './AdminAlert'
import { useUpdateInviteeTableRecord } from './firebase-hooks'
import {
  columnsEditableFields,
  useProcessRowUpdate,
} from './useProcessRowUpdate'

const CustomToolbar = () => (
  <GridToolbarContainer>
    <GridToolbarColumnsButton />
    <GridToolbarFilterButton />
    <GridToolbarDensitySelector />
    <GridToolbarExport />
  </GridToolbarContainer>
)

interface InviteesTabProps {
  inviteeRecords: ReadonlyArray<z.infer<typeof InviteeRecord>>
  loading: boolean
  error: string | void
}

export const InviteesTab = ({
  loading,
  error,
  inviteeRecords,
}: InviteesTabProps) => {
  // AdminAlert
  const { alertData, setAlertData, handleCloseAlert } = useAdminAlert()

  // Firebase update hook
  const updateInviteeTableRecord = useUpdateInviteeTableRecord()

  // COLUMN DEFS
  const inviteeColumns: GridColDef[] = [
    { field: 'id' },
    { field: 'name', headerName: 'Name', width: 160, editable: true },
    { field: 'email', headerName: 'Email', width: 200, editable: true },
    { field: 'mobile', headerName: 'Mobile', width: 130, editable: true },
    {
      field: 'guestCount',
      headerName: 'Guests',
      width: 60,
      type: 'number',
      editable: true,
    },
    {
      field: 'overallRsvp',
      headerName: 'RSVP',
      type: 'singleSelect',
      valueOptions: OverallRsvpDisposition.options,
      editable: true,
    },
    {
      field: 'street',
      headerName: 'Street',
      width: 200,
      editable: true,
    },
    { field: 'unit', headerName: 'Unit', width: 130, editable: true },
    { field: 'city', headerName: 'City', width: 130, editable: true },
    { field: 'state', headerName: 'State', width: 60, editable: true },
    { field: 'postal', headerName: 'Postal', width: 70, editable: true },

    { field: 'saveTheDateSent', headerName: 'STD Sent', type: 'boolean' },
    { field: 'invitationSent', headerName: 'Invite Sent', type: 'boolean' },
  ]

  const apiRef = useGridApiRef()
  const editableFields = columnsEditableFields(inviteeColumns)
  const { processRowUpdate, onProcessRowUpdateError } = useProcessRowUpdate({
    apiRef,
    setAlertData,
    editableFields,
    parser: identity,
    updater: updateInviteeTableRecord,
  })

  return (
    <Box sx={{ height: '87vh' }}>
      {error ? <Alert severity="error">{error}</Alert> : null}
      <ClientDataGrid
        apiRef={apiRef}
        loading={loading}
        density="compact"
        editMode="row"
        rows={inviteeRecords}
        columns={inviteeColumns}
        showToolbar
        slots={{ toolbar: CustomToolbar }}
        pageSizeOptions={[25, 50, 100]}
        processRowUpdate={processRowUpdate}
        onProcessRowUpdateError={onProcessRowUpdateError}
        initialState={{
          pagination: { paginationModel: { pageSize: 100 } },
          columns: {
            columnVisibilityModel: {
              id: false,
              street: false,
              unit: false,
              city: false,
              state: false,
              postal: false,
              saveTheDateSent: false,
              invitationSent: false,
            },
          },
        }}
      />
      <AdminAlert adminAlertData={alertData} onClose={handleCloseAlert} />
    </Box>
  )
}
