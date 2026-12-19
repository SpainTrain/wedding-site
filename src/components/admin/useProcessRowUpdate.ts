import { Dictionary, pick } from 'lodash'
import React from 'react'
import type { GridRowId } from '@mui/x-data-grid'

import { AdminAlertData } from './AdminAlert'

interface RowEditingApiRef {
  current: {
    stopRowEditMode: (params: {
      id: GridRowId
      ignoreModifications: boolean
    }) => void
  } | null
}

interface UseProcessRowUpdateProps<T extends Dictionary<unknown>> {
  /** From `useGridApiRef()`; used to discard a failed edit */
  apiRef: RowEditingApiRef
  setAlertData: (alert: AdminAlertData) => void
  /** Fields of the row that are sent to the updater (the editable columns) */
  editableFields: ReadonlyArray<string>
  parser: (newRowValues: unknown) => T
  updater: (id: string, newRowValues: T) => Promise<void>
}

/**
 * Handlers for the DataGrid's `processRowUpdate` / `onProcessRowUpdateError`.
 *
 * `processRowUpdate` saves through `updater` and shows a success alert. If the
 * save throws or rejects, the grid keeps the row in edit mode and calls
 * `onProcessRowUpdateError`, which shows the error alert and cancels the edit
 * so the row reverts to its old values (as the Pro-era handler did).
 */
export const useProcessRowUpdate = <T extends Dictionary<unknown>>({
  apiRef,
  setAlertData,
  editableFields,
  parser,
  updater,
}: UseProcessRowUpdateProps<T>) => {
  const lastRowId = React.useRef<GridRowId | undefined>(undefined)

  const processRowUpdate = React.useCallback(
    async <R extends { id: unknown }>(newRow: R): Promise<R> => {
      const newRowValues = pick(newRow, editableFields)
      console.log('Updating Record', newRow.id, newRowValues)
      lastRowId.current = newRow.id as GridRowId
      await updater(newRow.id as string, parser(newRowValues))
      setAlertData({ children: 'Successfully saved', severity: 'success' })
      return newRow
    },
    [editableFields, parser, setAlertData, updater]
  )

  const onProcessRowUpdateError = React.useCallback(
    (error: unknown) => {
      console.error(error)
      setAlertData({ children: 'Error while saving', severity: 'error' })
      const id = lastRowId.current
      if (id !== undefined) {
        // after the grid has finished handling the failure
        setTimeout(
          () =>
            apiRef.current?.stopRowEditMode({ id, ignoreModifications: true }),
          0
        )
      }
    },
    [apiRef, setAlertData]
  )

  return { processRowUpdate, onProcessRowUpdateError }
}

/** The `field` of every editable column in `columns` */
export const columnsEditableFields = (
  columns: ReadonlyArray<{ field: string; editable?: boolean }>
) => columns.filter((c) => c.editable === true).map((c) => c.field)
