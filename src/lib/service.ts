import PocketBase from 'pocketbase'
import type { TypedPocketBase } from '@data/pocketbase-types'

// Only call from a server route, after verifying the Stripe event or invitation.
export async function serviceClient() {
  const { POCKETBASE_URL, PB_SERVICE_EMAIL, PB_SERVICE_PASSWORD } = process.env
  if (!POCKETBASE_URL || !PB_SERVICE_EMAIL || !PB_SERVICE_PASSWORD) {
    throw new Error('Missing PocketBase service configuration')
  }
  const pb = new PocketBase(POCKETBASE_URL)
  await pb.collection('course_service').authWithPassword(PB_SERVICE_EMAIL, PB_SERVICE_PASSWORD)
  return pb as TypedPocketBase
}
