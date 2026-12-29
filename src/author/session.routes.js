import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import { z } from 'zod'
import { HttpError } from '../http.js'
import { clearSession, readSession, writeSession } from './access.js'
import { matchesPassword } from './password.js'

const WRONG_PASSWORDS = 5
const WINDOW = 15 * 60 * 1000

const signInForm = z.object({ password: z.string().min(1).max(200) })

const limitAttempts = () =>
  rateLimit({
    limit: WRONG_PASSWORDS,
    windowMs: WINDOW,
    skipSuccessfulRequests: true,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: () => {
      throw new HttpError(429)
    },
  })

export function sessionRoutes(sessions, passwordHash) {
  const routes = Router()

  routes.get('/sign-in', (request, response) => {
    if (response.locals.signedIn) return response.redirect('/author')
    response.render('sign-in', { title: 'Sign in', wrong: false })
  })

  routes.post('/sign-in', limitAttempts(), async (request, response) => {
    const form = signInForm.safeParse(request.body)
    if (!form.success || !(await matchesPassword(form.data.password, passwordHash))) {
      return response.status(401).render('sign-in', { title: 'Sign in', wrong: true })
    }
    writeSession(request, response, await sessions.open())
    response.redirect(303, '/author')
  })

  routes.post('/sign-out', async (request, response) => {
    const token = readSession(request)
    if (token) await sessions.close(token)
    clearSession(request, response)
    response.redirect(303, '/')
  })

  return routes
}
