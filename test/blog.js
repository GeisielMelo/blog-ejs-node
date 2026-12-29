import argon2 from 'argon2'
import { MongoClient } from 'mongodb'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { afterAll } from 'vitest'
import { createApp } from '../src/app.js'

const MONGO_URL = process.env.MONGO_URL ?? 'mongodb://localhost:27018'

const mongo = new MongoClient(MONGO_URL)
const database = mongo.db(`test-${randomUUID()}`)

afterAll(async () => {
  await database.dropDatabase()
  await mongo.close()
})

export const PASSWORD = 'a-long-enough-password'

export const hashFor = async (password) =>
  Buffer.from(await argon2.hash(password, { memoryCost: 1024, timeCost: 2, parallelism: 1 })).toString(
    'base64url',
  )

export async function startBlog(changes = {}) {
  for (const name of ['posts', 'sessions']) await database.collection(name).deleteMany()
  let time = Date.parse('2100-05-10T12:00:00Z')
  const servers = []

  async function serve(settingChanges) {
    const settings = {
      siteUrl: 'http://localhost:3000',
      timeZone: 'UTC',
      proxies: 1,
      blog: { title: 'Test blog', description: '', author: 'Author' },
      passwordHash: await hashFor(PASSWORD),
      ...settingChanges,
    }
    const app = await createApp({ database, settings, now: () => new Date(time) })
    const server = app.listen(0)
    await once(server, 'listening')
    servers.push(server)
    return new Visitor(`http://localhost:${server.address().port}`)
  }

  return {
    visitor: await serve(changes),
    restart: serve,
    advance: (milliseconds) => (time += milliseconds),
    stop: () => servers.forEach((server) => server.close()),
  }
}

export class Visitor {
  constructor(url, cookie = '') {
    this.url = url
    this.cookie = cookie
  }

  get(path) {
    return this.#send(path, {})
  }

  post(path, form = {}, headers = {}) {
    return this.#send(path, { method: 'POST', body: new URLSearchParams(form), headers })
  }

  withCookie(cookie) {
    return new Visitor(this.url, cookie)
  }

  trySignIn(password, address = '10.0.0.1') {
    return this.post('/sign-in', { password }, { 'x-forwarded-for': address })
  }

  async signIn() {
    const { cookies } = await this.trySignIn(PASSWORD)
    return this.withCookie(cookies[0].split(';')[0])
  }

  async write(action, title, body = 'Some text.') {
    const { location } = await this.post('/author/posts', { action, title, body })
    return location
  }

  async #send(path, { headers, ...options }) {
    const response = await fetch(this.url + path, {
      redirect: 'manual',
      headers: { cookie: this.cookie, ...headers },
      ...options,
    })
    return {
      status: response.status,
      location: response.headers.get('location'),
      cookies: response.headers.getSetCookie(),
      headers: response.headers,
      text: await response.text(),
    }
  }
}
