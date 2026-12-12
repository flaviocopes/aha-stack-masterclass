import Stripe from 'stripe'
import type { TeamsResponse } from '@data/pocketbase-types'

export function initStripe() {
  const key = process.env.STRIPE_SECRET_KEY
  if (!key) throw new Error('Missing Stripe secret key')
  return new Stripe(key)
}

export async function getCheckout(stripe: Stripe, team: TeamsResponse) {
  const session = await stripe.checkout.sessions.retrieve(team.stripe_subscription_id)
  if (session.id !== team.stripe_subscription_id ||
      session.client_reference_id !== team.id || session.mode !== 'subscription' ||
      session.metadata?.owner_id !== team.created_by) {
    throw new Error('Checkout does not match the team')
  }
  return session
}

export async function getSubscription(stripe: Stripe, team: TeamsResponse) {
  const id = team.stripe_subscription_id
  const price = process.env.STRIPE_PRICE_ID
  if (!id?.startsWith('sub_') || !price || !team.created_by) return null
  const sub = await stripe.subscriptions.retrieve(id)
  const { team_id, owner_id, what } = sub.metadata
  const legacy = owner_id === undefined && what === 'subscription_data'
  if (sub.id !== id || team_id !== team.id || (!legacy && owner_id !== team.created_by) ||
      !sub.items.data.some(item => item.price.id === price)) return null
  return sub
}

export async function cancelSubscription(team: TeamsResponse) {
  const stripe = initStripe()
  const sub = await getSubscription(stripe, team)
  if (!sub) return false
  if (sub.status === 'canceled' || sub.status === 'incomplete_expired') return true
  const result = await stripe.subscriptions.cancel(sub.id)
  return result.id === sub.id && result.status === 'canceled'
}

export async function stopTeamBilling(team: TeamsResponse) {
  const id = team.stripe_subscription_id
  if (!id) return team.status === 'inactive'
  if (!id.startsWith('cs_')) return cancelSubscription(team)
  if (team.status === 'active') return false
  const stripe = initStripe()
  const session = await getCheckout(stripe, team)
  if (session.status === 'expired') return true
  if (session.status !== 'open') return false
  const expired = await stripe.checkout.sessions.expire(session.id)
  return expired.id === session.id && expired.status === 'expired'
}
