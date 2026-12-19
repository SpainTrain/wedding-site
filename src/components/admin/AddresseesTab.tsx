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
// import { Add as AddIcon } from '@mui/icons-material'

import { InviteeRecord } from '../../../functions/src/schemas'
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

interface AddresseesTabProps {
  inviteeRecords: ReadonlyArray<z.infer<typeof InviteeRecord>>
  loading: boolean
  error: string | void
}

export const AddresseesTab = ({
  loading,
  error,
  inviteeRecords,
}: AddresseesTabProps) => {
  // AdminAlert
  const { alertData, setAlertData, handleCloseAlert } = useAdminAlert()

  // Firebase update hook
  const updateInviteeTableRecord = useUpdateInviteeTableRecord()

  // COLUMN DEFS
  const addresseeColumns: GridColDef[] = [
    { field: 'id' },
    { field: 'name', headerName: 'Name', width: 240, editable: true },
    { field: 'addressee', headerName: 'Addressee', width: 480, editable: true },
    { field: 'saveTheDateSent', headerName: 'STD Sent', type: 'boolean' },
  ]

  const apiRef = useGridApiRef()
  const editableFields = columnsEditableFields(addresseeColumns)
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
        columns={addresseeColumns}
        showToolbar
        slots={{ toolbar: CustomToolbar }}
        pageSizeOptions={[25, 50, 100]}
        initialState={{
          columns: { columnVisibilityModel: { id: false } },
          pagination: { paginationModel: { pageSize: 100 } },
        }}
        processRowUpdate={processRowUpdate}
        onProcessRowUpdateError={onProcessRowUpdateError}
      />
      <AdminAlert adminAlertData={alertData} onClose={handleCloseAlert} />
    </Box>
  )
}
