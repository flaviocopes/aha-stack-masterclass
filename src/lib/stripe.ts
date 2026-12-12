import Stripe from 'stripe'

export function initStripe() {
  const key = process.env.STRIPE_SECRET_KEY
  if (!key) throw new Error('Missing Stripe secret key')
  return new Stripe(key)
}
