import { getTeam, updateTeam } from '@data/pocketbase'
import { serviceClient } from '@lib/service'
import { getCheckout, getSubscription, initStripe } from '@lib/stripe'
import type { APIRoute } from 'astro'

export const POST: APIRoute = async ({ params, request, locals }) => {
  const team_id = params.team_id
  if (!team_id) return new Response(null, { status: 400 })
  const team = await getTeam(locals.pb, team_id)
  if (team.created_by !== locals.pb.authStore.record?.id) return new Response(null, { status: 403 })
  if (team.status === 'active') return new Response(null, { status: 409 })

  const team_page_url = new URL(
    '/app/api/stripe/callback/success/' + team_id,
    request.url
  ).toString()

  const stripe = initStripe()

  const previous = team.stripe_subscription_id
  if (previous?.startsWith('cs_')) {
    const checkout = await getCheckout(stripe, team)
    if (checkout.status === 'open' && checkout.url) {
      return new Response(null, { headers: { 'HX-Redirect': checkout.url } })
    }
    if (checkout.status !== 'expired') {
      return new Response('Waiting for Stripe to confirm the subscription.', { status: 409 })
    }
  } else if (previous) {
    const sub = await getSubscription(stripe, team)
    if (!sub || (sub.status !== 'canceled' && sub.status !== 'incomplete_expired')) {
      return new Response('Check the existing subscription first.', { status: 409 })
    }
  } else if (team.status !== 'inactive') {
    return new Response('Missing subscription. Check billing first.', { status: 409 })
  }

  const session = await stripe.checkout.sessions.create({
    client_reference_id: team_id,
    line_items: [
      {
        price: process.env.STRIPE_PRICE_ID,
        quantity: 1,
      },
    ],
    subscription_data: {
      metadata: {
        owner_id: team.created_by,
        team_id,
        team_page_url,
      },
    },
    metadata: {
      what: 'checkout_session',
      owner_id: team.created_by,
      team_id,
      team_page_url,
    },
    mode: 'subscription',
    success_url: team_page_url + '?refresh=true',
    cancel_url: team_page_url,
  }, { idempotencyKey: 'checkout-' + team_id + '-' + (previous || 'first') })

  const { url } = session

  if (!url) {
    throw new Error('An unexpected error happened')
  }

  const service = await serviceClient()
  const current = await getTeam(service, team_id)
  if (current.stripe_subscription_id !== previous || current.status === 'active') {
    return new Response('Billing changed. Reload the team.', { status: 409 })
  }
  await updateTeam(service, team_id, { id: team_id, stripe_subscription_id: session.id })

  const response = new Response(null, { status: 200 })
  response.headers.set('HX-Redirect', url)

  return response
}
