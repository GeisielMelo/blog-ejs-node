import { ObjectId } from 'mongodb'

const DUPLICATE_KEY = 11000
const NEWEST_FIRST = { publishedAt: -1, _id: -1 }

export class AddressTaken extends Error {}

const byId = (id) => ({ _id: ObjectId.createFromHexString(id) })
const toPost = ({ _id, ...post }) => ({ id: _id.toHexString(), ...post })

export class PostStore {
  constructor(database) {
    this.posts = database.collection('posts')
  }

  async prepare() {
    const withAddress = { address: { $exists: true } }
    await this.posts.createIndex({ address: 1 }, { unique: true, partialFilterExpression: withAddress })
    await this.posts.createIndex({ published: 1, ...NEWEST_FIRST })
  }

  async add(post) {
    const { insertedId } = await this.posts.insertOne({ ...post })
    return insertedId.toHexString()
  }

  async change(id, changes) {
    try {
      await this.posts.updateOne(byId(id), { $set: changes })
    } catch (error) {
      if (error.code === DUPLICATE_KEY) throw new AddressTaken()
      throw error
    }
  }

  async remove(id) {
    await this.posts.deleteOne(byId(id))
  }

  async find(id) {
    const post = await this.posts.findOne(byId(id))
    return post && toPost(post)
  }

  async findPublished(address) {
    const post = await this.posts.findOne({ address, published: true })
    return post && toPost(post)
  }

  async listPublished(skip, limit) {
    const newest = this.posts.find({ published: true }).sort(NEWEST_FIRST)
    return (await newest.skip(skip).limit(limit).toArray()).map(toPost)
  }

  countPublished() {
    return this.posts.countDocuments({ published: true })
  }

  async listAll() {
    const recent = this.posts.find({}, { projection: { body: 0 } }).sort({ updatedAt: -1 })
    return (await recent.toArray()).map(toPost)
  }
}
