const MESSAGES = {
  403: 'This form was sent from another site.',
  404: 'There is no page at this address.',
  413: 'That is too much text for one post.',
  429: 'Too many wrong passwords. Wait 15 minutes and try again.',
}
const BAD_REQUEST = 'The blog could not read this request.'
const FAILURE = 'The blog failed to answer. Try again later.'

export class HttpError extends Error {
  constructor(status) {
    super(`HTTP ${status}`)
    this.status = status
  }
}

export function onlyOwnForms(request, response, next) {
  const site = request.get('sec-fetch-site') ?? 'same-origin'
  if (request.method === 'POST' && site !== 'same-origin') throw new HttpError(403)
  next()
}

export function notFound() {
  throw new HttpError(404)
}

export function renderError(error, request, response, next) {
  if (response.headersSent) return next(error)
  const status = error.status >= 400 && error.status < 500 ? error.status : 500
  if (status === 500) console.error(error)
  const message = status === 500 ? FAILURE : (MESSAGES[status] ?? BAD_REQUEST)
  response.status(status).render('error', { title: message, status, message })
}
