import 'dotenv/config'
import { createServer } from 'node:http'
import { pathToFileURL } from 'node:url'
import mongoose from 'mongoose'
import { createApp } from './app.js'
import { connectDatabase } from './config/database.js'
import { validateEnvironment } from './config/env.js'

export async function startServer() {
  const config = validateEnvironment()
  await connectDatabase(config.mongodbUri)

  const app = createApp({ clientOrigin: config.clientOrigin })
  const server = createServer(app)

  try {
    await new Promise((resolve, reject) => {
      server.once('error', reject)
      server.listen(config.port, resolve)
    })
  } catch (error) {
    await mongoose.disconnect()
    throw error
  }

  const shutdown = () => {
    server.close(() => {
      mongoose.disconnect().then(() => {
        process.exitCode = 0
      }).catch((error) => {
        console.error('Failed to disconnect from MongoDB:', error.message)
        process.exitCode = 1
      })
    })
  }
  process.once('SIGINT', shutdown)
  process.once('SIGTERM', shutdown)

  return server
}

const isMainModule = process.argv[1]
  && pathToFileURL(process.argv[1]).href === import.meta.url

if (isMainModule) {
  startServer().catch((error) => {
    console.error('Failed to start RecruitFlow API:', error.message)
    process.exitCode = 1
  })
}
