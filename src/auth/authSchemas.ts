import { z } from 'zod'
import { legacyEmail } from '../../functions/src/schemas'

export const Claims = z.object({
  admin: z.boolean().optional(),
})

export const AppUser = z.object({
  id: z.string(),
  email: legacyEmail,
  mobile: z.string().optional(),
  photoURL: z.url().optional(),
  displayName: z.string().optional(),
  token: z.string(),
  claims: Claims,
})
