import type Stripe from 'stripe'
import type { APIRoute } from 'astro'
import { updateTeam, getTeam, addActivity } from '@data/pocketbase'
import { TeamsStatusOptions } from '@data/pocketbase-types'
import { getCheckout, initStripe } from '@lib/stripe'
import { serviceClient } from '@lib/service'

export const POST: APIRoute = async ({ request }) => {
  const signature = request.headers.get('stripe-signature')
  const { STRIPE_WEBHOOK_SECRET, STRIPE_PRICE_ID } = process.env
  if (!STRIPE_WEBHOOK_SECRET || !STRIPE_PRICE_ID) return new Response(null, { status: 503 })
  if (!signature) return new Response(null, { status: 400 })
  const stripe = initStripe()
  let event: Stripe.Event
  try {
    event = stripe.webhooks.constructEvent(await request.text(), signature, STRIPE_WEBHOOK_SECRET)
  } catch {
    return new Response('Invalid signature', { status: 400 })
  }

  const ok = () => new Response(null, { status: 204 })
  if (event.type !== 'customer.subscription.created' &&
      event.type !== 'customer.subscription.updated' &&
      event.type !== 'customer.subscription.deleted') return ok()

  const snapshot = event.data.object
  if (!snapshot.metadata.team_id) return ok()
  // Stripe can retry or deliver events out of order. Read the current state.
  const sub = await stripe.subscriptions.retrieve(snapshot.id)
  const { team_id, owner_id } = sub.metadata
  if (!team_id || team_id !== snapshot.metadata.team_id || !sub.items.data.some(item => item.price.id === STRIPE_PRICE_ID)) return ok()

  const pb = await serviceClient()
  const team = await getTeam(pb, team_id).catch(error => {
    if (error.status === 404) return null
    throw error
  })
  if (!team) return ok()
  const same = team.stripe_subscription_id === sub.id
  // Older Checkout sessions had no owner_id. Only sync an existing link.
  const legacy = owner_id === undefined && sub.metadata.what === 'subscription_data'
  if (legacy ? !same : !owner_id || team.created_by !== owner_id) return ok()
  const active = sub.status === 'active' || sub.status === 'trialing'
  if (!same && team.stripe_subscription_id?.startsWith('cs_')) {
    const session = await getCheckout(stripe, team)
    const linked = session.subscription
    if (!linked) return new Response(null, { status: 503 })
    if ((typeof linked === 'string' ? linked : linked.id) !== sub.id) return ok()
  } else if (!same && (!active || team.status === TeamsStatusOptions.active)) return ok()
  const status = active ? TeamsStatusOptions.active : TeamsStatusOptions.freezed
  if (same && team.status === status) return ok()

  await updateTeam(pb, team_id, { id: team_id, status, stripe_subscription_id: sub.id })
  await addActivity({
    pb,
    team: team_id,
    project: '',
    text: active ? 'Subscription active' : 'Subscription inactive',
    type: active ? 'subscription_created' : 'subscription_deleted',
  })
  return ok()
}
