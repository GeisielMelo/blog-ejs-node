import { MongoClient } from 'mongodb'
import { createApp } from './app.js'
import { loadSettings } from './settings.js'

const settings = loadSettings(process.env)
const mongo = await new MongoClient(settings.mongoUrl).connect()
const app = await createApp({ database: mongo.db(), settings })

const server = app.listen(settings.port, (error) => {
  if (error) throw error
  console.log(`${settings.blog.title} is at ${settings.siteUrl}`)
})

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => server.close(() => mongo.close()))
}
