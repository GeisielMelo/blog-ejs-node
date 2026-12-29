import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { hashFor, PASSWORD, startBlog } from './blog.js'

const DAY = 24 * 60 * 60 * 1000

let blog, visitor

beforeEach(async () => {
  blog = await startBlog()
  visitor = blog.visitor
})

afterEach(() => blog.stop())

const canWrite = async (someone) => (await someone.get('/author')).status === 200

describe('visitors', () => {
  test('cannot read or change anything in the author area', async () => {
    const author = await visitor.signIn()
    const post = await author.write('publish', 'Mine', 'Original')
    const draft = await author.write('save', 'Private draft')
    const form = { action: 'publish', title: 'Hacked', body: 'Hacked' }

    for (const path of ['/author', '/author/posts/new', post, `${draft}/preview`]) {
      expect((await visitor.get(path)).location).toBe('/sign-in')
    }
    for (const path of ['/author/posts', post, draft, `${post}/delete`]) {
      expect((await visitor.post(path, form)).location).toBe('/sign-in')
    }

    expect((await visitor.get('/')).text).not.toContain('Hacked')
    expect((await visitor.get('/posts/mine')).text).toContain('Original')
  })
})

describe('password', () => {
  test('is required to sign in', async () => {
    for (const password of ['wrong-password', '']) {
      const answer = await visitor.trySignIn(password)
      expect(answer.status).toBe(401)
      expect(answer.cookies).toEqual([])
    }
  })

  test('cannot be guessed without limit from one address', async () => {
    for (let attempt = 1; attempt <= 5; attempt++) {
      expect((await visitor.trySignIn('wrong-password')).status).toBe(401)
    }

    expect((await visitor.trySignIn(PASSWORD)).status).toBe(429)
    expect((await visitor.trySignIn(PASSWORD, '10.0.0.2')).status).toBe(303)
  })

  test('does not count when it is right', async () => {
    for (let attempt = 1; attempt <= 6; attempt++) {
      expect((await visitor.trySignIn(PASSWORD)).status).toBe(303)
    }
  })

  test('closes the open sessions when it changes', async () => {
    const author = await visitor.signIn()
    const restarted = await blog.restart({ passwordHash: await hashFor('another-long-password') })

    expect(await canWrite(restarted.withCookie(author.cookie))).toBe(false)
  })
})

describe('session', () => {
  test('stops working after signing out, even for a copied cookie', async () => {
    const author = await visitor.signIn()
    expect(await canWrite(author)).toBe(true)

    await author.post('/sign-out')

    expect(await canWrite(author)).toBe(false)
  })

  test('lasts 30 days after the last visit', async () => {
    const author = await visitor.signIn()
    blog.advance(29 * DAY)
    expect(await canWrite(author)).toBe(true)
    blog.advance(29 * DAY)
    expect(await canWrite(author)).toBe(true)
    blog.advance(31 * DAY)
    expect(await canWrite(author)).toBe(false)
  })

  test('is out of reach for scripts and plain HTTP', async () => {
    const [local] = (await visitor.trySignIn(PASSWORD)).cookies
    expect(local).toContain('HttpOnly')
    expect(local).not.toContain('Secure')

    const online = await blog.restart({ siteUrl: 'https://blog.example.com' })
    const [secure] = (await online.trySignIn(PASSWORD)).cookies
    expect(secure).toContain('Secure')
  })

  test('cannot be used by a form on another site', async () => {
    const author = await visitor.signIn()
    const form = { action: 'publish', title: 'Forged', body: 'Forged' }

    for (const site of ['cross-site', 'same-site']) {
      expect((await author.post('/author/posts', form, { 'sec-fetch-site': site })).status).toBe(403)
    }

    expect((await visitor.get('/')).text).not.toContain('Forged')
  })
})

describe('mistakes', () => {
  test('in the address or the form get an answer instead of a crash', async () => {
    const author = await visitor.signIn()

    expect((await visitor.get('/nothing-here')).status).toBe(404)
    expect((await visitor.get('/posts/%E0%A4%A')).status).toBe(400)
    expect((await author.get('/author/posts/not-an-id')).status).toBe(404)
    expect((await author.post('/author/posts', 'title=a&title=b&body=c')).status).toBe(422)
    expect((await author.post('/author/posts', { title: 'Big', body: 'a'.repeat(1_100_000) })).status).toBe(
      413,
    )
  })
})
