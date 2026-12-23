// Verifies the Firebase ID token sent by the browser (Authorization: Bearer <token>).
// Firebase Auth stays the identity provider; only the data moved to MongoDB.
//
// The token is checked with `jose` against Google's public signing keys, exactly as described in the Firebase docs
// for verifying ID tokens with a third-party JWT library. (firebase-admin is not used at runtime: it loads the
// ESM-only `jose` through require(), which the Vercel function launcher cannot do.)

const PROJECT_ID = process.env.FIREBASE_PROJECT_ID || 'house-marketplace-app-b48c9'
const JWKS_URL = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'

let verifier // created once per warm function instance so Google's keys are cached

async function getVerifier() {
  if (!verifier) {
    // jose is ESM-only: a dynamic import() works from CommonJS where require() does not.
    const { createRemoteJWKSet, jwtVerify } = await import('jose')
    const keys = createRemoteJWKSet(new URL(JWKS_URL))
    verifier = (token) =>
      jwtVerify(token, keys, {
        issuer: `https://securetoken.google.com/${PROJECT_ID}`,
        audience: PROJECT_ID,
        algorithms: ['RS256'],
      })
  }
  return verifier
}

// Returns { uid, email, name } for a valid token, or null when the request is not authenticated.
async function getUser(req) {
  const match = (req.headers.authorization || '').match(/^Bearer (.+)$/)
  if (!match) return null

  try {
    const { payload } = await (await getVerifier())(match[1])
    if (!payload.sub) return null
    return { uid: payload.sub, email: payload.email, name: payload.name }
  } catch {
    return null
  }
}

module.exports = { getUser }
