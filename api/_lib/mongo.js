// MongoDB connection shared by all API functions.
// The client is cached on `global` so warm serverless invocations reuse the connection.

const { MongoClient } = require('mongodb')

const cache = global.__houseMarketplaceMongo || (global.__houseMarketplaceMongo = {})

async function ensureIndexes(db) {
  // Replace the three composite indexes Firestore needed (see firebase_setup.md)
  await Promise.all([
    db.collection('listings').createIndex({ type: 1, createdAt: -1 }),
    db.collection('listings').createIndex({ offer: 1, createdAt: -1 }),
    db.collection('listings').createIndex({ userRef: 1, createdAt: -1 }),
    db.collection('listings').createIndex({ legacyId: 1 }, { unique: true, sparse: true }),
    db.collection('users').createIndex({ uid: 1 }, { unique: true }),
  ])
}

async function getDb() {
  const uri = process.env.MONGODB_URI
  if (!uri) throw new Error('MONGODB_URI is not configured')

  if (!cache.promise) {
    const client = new MongoClient(uri, { maxPoolSize: 5, serverSelectionTimeoutMS: 8000 })
    cache.promise = client
      .connect()
      .then(async () => {
        const db = client.db() // database name comes from the connection string
        await ensureIndexes(db)
        return db
      })
      .catch((error) => {
        cache.promise = null // allow a retry on the next invocation
        throw error
      })
  }

  return cache.promise
}

module.exports = { getDb }
