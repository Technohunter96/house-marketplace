// GET  /api/listings?type=rent|sale&offer=true&userRef=<uid>&limit=10&before=<ISO date>
// POST /api/listings            (signed in)

const { getDb } = require('../_lib/mongo')
const { getUser } = require('../_lib/auth')
const { route, send } = require('../_lib/http')
const { parseListing, serialize } = require('../_lib/listings')

module.exports = route(['GET', 'POST'], async (req, res) => {
  const db = await getDb()
  const listings = db.collection('listings')

  if (req.method === 'GET') {
    const { type, offer, userRef, before } = req.query
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 50)

    const filter = {}
    if (type === 'rent' || type === 'sale') filter.type = type
    if (offer === 'true') filter.offer = true
    if (typeof userRef === 'string' && userRef) filter.userRef = userRef
    if (typeof before === 'string' && before) {
      const date = new Date(before)
      if (Number.isNaN(date.getTime())) return send(res, 400, { error: 'before must be an ISO date' })
      filter.createdAt = { $lt: date }
    }

    const docs = await listings.find(filter).sort({ createdAt: -1 }).limit(limit).toArray()

    // `next` is the cursor for the "Load more" button; null when there is nothing more to load.
    const next = docs.length === limit ? docs[docs.length - 1].createdAt.toISOString() : null
    return send(res, 200, { listings: docs.map(serialize), next })
  }

  // POST
  const user = await getUser(req)
  if (!user) return send(res, 401, { error: 'Sign in required' })

  const { listing, error } = parseListing(req.body)
  if (error) return send(res, 400, { error })

  const now = new Date()
  const doc = { ...listing, userRef: user.uid, createdAt: now, updatedAt: now }
  const { insertedId } = await listings.insertOne(doc)
  return send(res, 201, { id: String(insertedId) })
})
