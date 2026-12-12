import type { APIRoute } from 'astro'

export const GET: APIRoute = async ({ locals, params, url }) => {
  const { pb } = locals
  const { id } = params
  const name = url.searchParams.get('name')
  const thumb = url.searchParams.get('thumb')
  const missing = () => new Response(null, { status: 404 })

  if (!pb.authStore.isValid) return new Response(null, { status: 401 })
  if (!id || !/^[a-zA-Z0-9_-]+$/.test(id) || !name) return missing()
  if (thumb !== '0x200' && thumb !== '0x800') return missing()

  const task = await pb.collection('tasks').getOne(id).catch(error => {
    if (error.status === 404 || error.status === 403) return null
    throw error
  })
  if (!task || !task.images?.includes(name)) return missing()

  const token = await pb.files.getToken()
  const file = pb.files.getURL(task, name, { thumb, token })
  const image = await fetch(file, { redirect: 'error' })
  const type = image.headers.get('content-type')?.split(';')[0]
  if (!image.ok || !type || !['image/png', 'image/jpeg', 'image/gif', 'image/webp'].includes(type)) {
    await image.body?.cancel()
    return missing()
  }

  return new Response(image.body, {
    headers: {
      'Content-Type': type,
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  })
}
