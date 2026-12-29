import { parseCookie } from 'cookie'
import { SESSION_LIFETIME } from './sessions.js'

const NAME = 'session'

const optionsFor = (request) => ({
  httpOnly: true,
  sameSite: 'lax',
  secure: request.app.locals.siteUrl.startsWith('https:'),
})

export const readSession = (request) => parseCookie(request.get('cookie') ?? '')[NAME]

export const writeSession = (request, response, token) =>
  response.cookie(NAME, token, { ...optionsFor(request), maxAge: SESSION_LIFETIME })

export const clearSession = (request, response) => response.clearCookie(NAME, optionsFor(request))

export function identifyAuthor(sessions) {
  return async (request, response, next) => {
    const token = readSession(request)
    response.locals.signedIn = Boolean(token) && (await sessions.use(token))
    if (response.locals.signedIn) {
      response.set('Cache-Control', 'no-store')
      writeSession(request, response, token)
    }
    next()
  }
}

export function requireAuthor(request, response, next) {
  if (!response.locals.signedIn) return response.redirect(303, '/sign-in')
  next()
}
