import { addressFrom } from './address.js'
import { AddressTaken } from './post-store.js'

const POSTS_PER_PAGE = 10
const POSTS_IN_FEED = 20

export class Posts {
  constructor(store, now) {
    this.store = store
    this.now = now
  }

  async page(number) {
    const [posts, total] = await Promise.all([
      this.store.listPublished((number - 1) * POSTS_PER_PAGE, POSTS_PER_PAGE),
      this.store.countPublished(),
    ])
    return { posts, number, last: Math.max(1, Math.ceil(total / POSTS_PER_PAGE)) }
  }

  latest() {
    return this.store.listPublished(0, POSTS_IN_FEED)
  }

  all() {
    return this.store.listAll()
  }

  find(id) {
    return this.store.find(id)
  }

  findPublished(address) {
    return this.store.findPublished(address)
  }

  create(content) {
    return this.store.add({ ...content, published: false, updatedAt: this.now() })
  }

  save(post, content) {
    return this.store.change(post.id, { ...content, updatedAt: this.now() })
  }

  unpublish(post, content) {
    return this.save(post, { ...content, published: false })
  }

  async publish(post, content) {
    const publication = { ...content, published: true, publishedAt: post.publishedAt ?? this.now() }
    if (post.address) return this.save(post, publication)
    const address = addressFrom(content.title)
    for (let copy = 1; ; copy++) {
      try {
        return await this.save(post, { ...publication, address: copy === 1 ? address : `${address}-${copy}` })
      } catch (error) {
        if (!(error instanceof AddressTaken)) throw error
      }
    }
  }

  remove(post) {
    return this.store.remove(post.id)
  }
}
