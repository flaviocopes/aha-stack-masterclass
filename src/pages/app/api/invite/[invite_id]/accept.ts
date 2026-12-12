import { serviceClient } from '@lib/service'
import {
  addMember,
  deleteInvite,
  getInvite,
  addActivity,
  getTeam,
} from '@src/data/pocketbase'


import type { APIRoute } from 'astro'

export const POST: APIRoute = async ({ params, locals }) => {
  const invite = await getInvite(locals.pb, params.invite_id!)
  const user = locals.pb.authStore.record
  if (!user?.verified || user.email !== invite.email) return new Response(null, { status: 403 })
  const team = await getTeam(locals.pb, invite.team)

  if (invite) {
    await addMember(await serviceClient(), invite.team, user.id)
    await deleteInvite(locals.pb, params.invite_id!)

    await addActivity({
      pb: locals.pb,
      team: team.id,
      project: '',
      text: `Team ${team.name} invite accepted`,
      type: 'invite_accepted',
    })
  }

  return new Response(null, {
    status: 204,
    statusText: 'No Content',
    headers: {
      'HX-Redirect': invite ? `/app/team/${invite.team}` : '/app/dashboard',
    },
  })
}
