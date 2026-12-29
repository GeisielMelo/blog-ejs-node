import { createHash, randomBytes } from 'node:crypto'

export const SESSION_LIFETIME = 30 * 24 * 60 * 60 * 1000

const sha256 = (text) => createHash('sha256').update(text).digest('base64url')

export class Sessions {
  constructor(database, passwordHash, now) {
    this.sessions = database.collection('sessions')
    this.password = sha256(passwordHash)
    this.now = now
  }

  async prepare() {
    await this.sessions.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 })
  }

  async open() {
    const token = randomBytes(32).toString('base64url')
    await this.sessions.insertOne({ _id: sha256(token), password: this.password, expiresAt: this.#expiry() })
    return token
  }

  async use(token) {
    const result = await this.sessions.updateOne(
      { _id: sha256(token), password: this.password, expiresAt: { $gt: this.now() } },
      { $set: { expiresAt: this.#expiry() } },
    )
    return result.matchedCount === 1
  }

  async close(token) {
    await this.sessions.deleteOne({ _id: sha256(token) })
  }

  #expiry() {
    return new Date(this.now().getTime() + SESSION_LIFETIME)
  }
}
