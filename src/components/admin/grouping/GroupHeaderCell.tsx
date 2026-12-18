import React from 'react'
import { Box, IconButton, Typography } from '@mui/material'
import {
  ExpandMore as ExpandMoreIcon,
  ChevronRight as ChevronRightIcon,
} from '@mui/icons-material'

import type { GroupHeaderRow } from './useGuestGrouping'

interface GroupHeaderCellProps {
  row: GroupHeaderRow
  onToggle: (groupKey: string) => void
}

/** Content of a group header row: spans the whole row, toggles on click. */
export const GroupHeaderCell = ({ row, onToggle }: GroupHeaderCellProps) => (
  <Box
    sx={{
      display: 'flex',
      alignItems: 'center',
      width: '100%',
      cursor: 'pointer',
    }}
    onClick={() => onToggle(row.groupKey)}
  >
    <IconButton
      size="small"
      aria-label={row.isCollapsed ? 'See children' : 'Hide children'}
      aria-expanded={!row.isCollapsed}
      onClick={(event) => {
        event.stopPropagation()
        onToggle(row.groupKey)
      }}
    >
      {row.isCollapsed ? (
        <ChevronRightIcon fontSize="small" />
      ) : (
        <ExpandMoreIcon fontSize="small" />
      )}
    </IconButton>
    <Typography variant="body2" component="span" sx={{ fontWeight: 600 }}>
      {`${row.groupName} (${row.guestCount})`}
    </Typography>
  </Box>
)
