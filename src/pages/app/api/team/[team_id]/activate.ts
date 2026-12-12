import { getTeam } from '@data/pocketbase'
import { initStripe } from '@lib/stripe'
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
      team_id,
      team_page_url,
    },
    mode: 'subscription',
    success_url: team_page_url + '?refresh=true',
    cancel_url: team_page_url,
  })

  const { url } = session

  if (!url) {
    throw new Error('An unexpected error happened')
  }

  const response = new Response(null, { status: 200 })
  response.headers.set('HX-Redirect', url)

  return response
}
