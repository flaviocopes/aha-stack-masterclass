import { getCurrentUserName, setCurrentUserName, getCookie } from '@lib/auth'

import { addActivity } from '@src/data/pocketbase'

import type { APIRoute } from 'astro'

export const PUT: APIRoute = async ({ request, locals }) => {
  const formData = await request.formData()
  const name = (formData.get('name') as string)?.trim()
  const oldName = getCurrentUserName(locals.pb) || 'unnamed'

  await setCurrentUserName(locals.pb, name)

  await addActivity({
    pb: locals.pb,
    team: '',
    project: '',
    text: `Name changed from ${oldName} to ${name}`,
    type: 'name_change',
  })

  return new Response(null, {
    status: 204,
    statusText: 'No Content',
    headers: {
      'Set-Cookie': getCookie(locals.pb),
      'HX-Redirect': '/app/settings',
    },
  })
}
