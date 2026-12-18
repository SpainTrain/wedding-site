import './constants'
import { seedAll } from './seed'

export default async function globalSetup() {
  await seedAll()
}
