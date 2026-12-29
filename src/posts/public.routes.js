import { Router } from 'express'
import { notFound } from '../http.js'
import { toExcerpt } from './markdown.js'
import { renderPost } from './render-post.js'

const PAGE_NUMBER = /^[1-9]\d{0,5}$/

export function publicRoutes(posts) {
  const routes = Router()

  routes.get('/', async (request, response) => {
    const { page: wanted = '1' } = request.query
    if (!PAGE_NUMBER.test(wanted)) notFound()
    const page = await posts.page(Number(wanted))
    if (page.number > page.last) notFound()
    response.render('home', { title: '', page, toExcerpt })
  })

  routes.get('/posts/:address', async (request, response) => {
    const post = (await posts.findPublished(request.params.address)) ?? notFound()
    renderPost(response, post)
  })

  routes.get('/feed.xml', async (request, response) => {
    response.type('application/rss+xml').render('feed', { posts: await posts.latest(), toExcerpt })
  })

  return routes
}
