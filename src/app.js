import { fileURLToPath } from 'node:url'
import express from 'express'
import helmet from 'helmet'
import { identifyAuthor } from './author/access.js'
import { sessionRoutes } from './author/session.routes.js'
import { Sessions } from './author/sessions.js'
import { dateFormats } from './dates.js'
import { notFound, onlyOwnForms, renderError } from './http.js'
import { authorRoutes } from './posts/author.routes.js'
import { PostStore } from './posts/post-store.js'
import { Posts } from './posts/posts.js'
import { publicRoutes } from './posts/public.routes.js'

const folder = (name) => fileURLToPath(new URL(`../${name}`, import.meta.url))

export async function createApp({ database, settings, now = () => new Date() }) {
  const store = new PostStore(database)
  const sessions = new Sessions(database, settings.passwordHash, now)
  await Promise.all([store.prepare(), sessions.prepare()])
  const posts = new Posts(store, now)
  const https = settings.siteUrl.startsWith('https:')

  const app = express()
  app.set('trust proxy', settings.proxies)
  app.set('views', folder('views'))
  app.set('view engine', 'ejs')
  Object.assign(app.locals, {
    blog: settings.blog,
    siteUrl: settings.siteUrl,
    ...dateFormats(settings.timeZone),
  })

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          'img-src': ["'self'", 'https:', 'data:'],
          'upgrade-insecure-requests': https ? [] : null,
        },
      },
    }),
  )
  app.use(express.static(folder('public'), { maxAge: '1h' }))
  app.get('/health', async (request, response) => {
    await database.command({ ping: 1 })
    response.json({ status: 'ok' })
  })
  app.use(onlyOwnForms)
  app.use(express.urlencoded({ extended: false, limit: '1mb' }))
  app.use(identifyAuthor(sessions))
  app.use(publicRoutes(posts))
  app.use(sessionRoutes(sessions, settings.passwordHash))
  app.use('/author', authorRoutes(posts))
  app.use(notFound)
  app.use(renderError)
  return app
}
