// Verifies the Firebase ID token sent by the browser (Authorization: Bearer <token>).
// Firebase Auth stays the identity provider; only the data moved to MongoDB.

const { initializeApp, getApps, cert } = require('firebase-admin/app')
const { getAuth } = require('firebase-admin/auth')

function getFirebaseAuth() {
  if (getApps().length === 0) {
    const encoded = process.env.FIREBASE_SERVICE_ACCOUNT
    if (!encoded) throw new Error('FIREBASE_SERVICE_ACCOUNT is not configured')
    const serviceAccount = JSON.parse(Buffer.from(encoded, 'base64').toString('utf8'))
    initializeApp({ credential: cert(serviceAccount) })
  }
  return getAuth()
}

// Returns the decoded token ({ uid, email, name, ... }) or null when the request is not authenticated.
async function getUser(req) {
  const header = req.headers.authorization || ''
  const match = header.match(/^Bearer (.+)$/)
  if (!match) return null

  try {
    return await getFirebaseAuth().verifyIdToken(match[1])
  } catch {
    return null
  }
}

module.exports = { getUser, getFirebaseAuth }
