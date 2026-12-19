import { z } from 'zod'
import { useState, useEffect } from 'react'
import type { Functions, HttpsCallable } from 'firebase/functions'
import { useRollbar } from '@rollbar/react'

import {
  StreetViewStaticReqCallBody,
  StreetViewStaticResCallBody,
} from '../functions/src/schemas'

import { getFirebaseApp, isFirebaseEmulatorEnabled } from './config'

type StreetViewReq = z.infer<typeof StreetViewStaticReqCallBody>
type StreetViewRes = z.infer<typeof StreetViewStaticResCallBody>

// firebase/functions is loaded on demand (dynamic import) so it is not part of
// any page's initial JS. Init and emulator connect run once per instance.
let functionsPromise: Promise<Functions> | undefined
export const getFirebaseFunctions = (): Promise<Functions> => {
  if (!functionsPromise) {
    functionsPromise = import('firebase/functions').then(
      ({ getFunctions, connectFunctionsEmulator }) => {
        const functions = getFunctions(getFirebaseApp())
        if (isFirebaseEmulatorEnabled()) {
          connectFunctionsEmulator(functions, 'localhost', 5001)
        }
        return functions
      }
    )
    // Allow a retry if the chunk failed to load.
    functionsPromise.catch(() => {
      functionsPromise = undefined
    })
  }
  return functionsPromise
}

let streetViewCallable:
  | Promise<HttpsCallable<StreetViewReq, StreetViewRes>>
  | undefined
export const getStreetViewStaticUrl = async (req: StreetViewReq) => {
  if (!streetViewCallable) {
    streetViewCallable = Promise.all([
      import('firebase/functions'),
      getFirebaseFunctions(),
    ]).then(([{ httpsCallable }, functions]) =>
      httpsCallable<StreetViewReq, StreetViewRes>(
        functions,
        'getStreetViewStatic'
      )
    )
    streetViewCallable.catch(() => {
      streetViewCallable = undefined
    })
  }
  return (await streetViewCallable)(req)
}

const loadingImg =
  'https://image.shutterstock.com/image-vector/ui-image-placeholder-wireframes-apps-260nw-1037719204.jpg'
export const useGetStreetViewStaticUrl = (location: string): string => {
  const rollbar = useRollbar()
  const [imgUrl, setImgUrl] = useState(loadingImg)

  useEffect(() => {
    const load = async () => {
      try {
        const result = await getStreetViewStaticUrl({ location })
        const body = StreetViewStaticResCallBody.parse(result?.data)
        if (!active) {
          return
        }
        setImgUrl(body.url)
      } catch (err) {
        // Keep the placeholder. Never reject: the caller doesn't await this.
        if (active) {
          rollbar.error('getStreetViewStaticUrl failed', err as Error)
        }
      }
    }
    let active = true
    void load()
    return () => {
      active = false
    }
  }, [location, rollbar])

  return imgUrl
}
