import mongoose from 'mongoose'

export async function connectDatabase(uri) {
  if (!uri) {
    throw new Error('A MongoDB URI is required to connect to the database.')
  }

  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 10000,
  })

  return mongoose.connection
}
