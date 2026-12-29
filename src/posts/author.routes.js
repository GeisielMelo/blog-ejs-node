import { Router } from 'express'
import { requireAuthor } from '../author/access.js'
import { notFound } from '../http.js'
import { readPostForm } from './post-form.js'
import { renderPost } from './render-post.js'

const ID = /^[0-9a-f]{24}$/
const NEW_POST = { title: '', body: '', published: false }

export function authorRoutes(posts) {
  const routes = Router()
  routes.use(requireAuthor)

  routes.param('id', async (request, response, next, id) => {
    request.post = (ID.test(id) && (await posts.find(id))) || notFound()
    next()
  })

  routes.get('/', async (request, response) => {
    response.render('author', { title: 'Your posts', posts: await posts.all() })
  })

  routes.get('/posts/new', (request, response) => showEditor(response, NEW_POST))

  routes.post('/posts', async (request, response) => {
    const publishing = request.body?.action === 'publish'
    const { content, problems } = readPostForm(request.body, publishing)
    if (problems.length) return showEditor(response, { ...NEW_POST, ...content }, problems)
    const id = await posts.create(content)
    if (publishing) await posts.publish({ id }, content)
    response.redirect(303, `/author/posts/${id}`)
  })

  routes.get('/posts/:id', (request, response) => showEditor(response, request.post))

  routes.post('/posts/:id', async (request, response) => {
    const { post } = request
    const action = request.body?.action
    const isPublic = action === 'publish' || (post.published && action !== 'unpublish')
    const { content, problems } = readPostForm(request.body, isPublic)
    if (problems.length) return showEditor(response, { ...post, ...content }, problems)
    if (action === 'publish') await posts.publish(post, content)
    else if (action === 'unpublish') await posts.unpublish(post, content)
    else await posts.save(post, content)
    response.redirect(303, `/author/posts/${post.id}`)
  })

  routes.get('/posts/:id/preview', (request, response) => {
    renderPost(response, request.post, { preview: true })
  })

  routes.post('/posts/:id/delete', async (request, response) => {
    await posts.remove(request.post)
    response.redirect(303, '/author')
  })

  return routes
}

function showEditor(response, post, problems = []) {
  const title = post.id ? 'Edit post' : 'New post'
  response.status(problems.length ? 422 : 200).render('editor', { title, post, problems })
}
