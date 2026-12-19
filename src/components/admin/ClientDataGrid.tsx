import * as React from 'react'
import createCache from '@emotion/cache'
import { CacheProvider } from '@emotion/react'
import { DataGrid, DataGridProps, GridValidRowModel } from '@mui/x-data-grid'

// DataGrid's own styles use `:first-child`, which emotion flags as unsafe for
// server-side rendering (in dev, on the client too, as the MUI opt-out comment
// doesn't survive emotion 11.9's check). The grid is only ever rendered on the
// client (below), so the warning doesn't apply to it. Silence it for the grid
// only, via a dedicated cache, rather than app-wide.
let gridCache: ReturnType<typeof createCache> | undefined
const getGridCache = () => {
  if (!gridCache) {
    gridCache = createCache({ key: 'css-grid', prepend: true })
    gridCache.compat = true
  }
  return gridCache
}

/**
 * DataGrid that renders only after mount. The admin pages are auth-gated, so
 * the server only ever renders a loading/signed-out state; server-rendering
 * the grid just emits its emotion CSS-variable <style>, which the client
 * renders differently (hydration text mismatch). Effects run synchronously
 * inside RTL's act(), so jsdom tests still see the grid right after render.
 */
export function ClientDataGrid<R extends GridValidRowModel = GridValidRowModel>(
  props: DataGridProps<R>
): React.JSX.Element | null {
  const [mounted, setMounted] = React.useState(false)
  React.useEffect(() => setMounted(true), [])
  return mounted ? (
    <CacheProvider value={getGridCache()}>
      <DataGrid {...props} />
    </CacheProvider>
  ) : null
}
