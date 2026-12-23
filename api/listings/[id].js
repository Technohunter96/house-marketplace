// GET    /api/listings/:id
// PUT    /api/listings/:id   (owner only)
// DELETE /api/listings/:id   (owner only, also deletes the images the owner uploaded)

const { getDb } = require('../_lib/mongo')
const { getUser } = require('../_lib/auth')
const { route, send, toObjectId } = require('../_lib/http')
const { parseListing, serialize } = require('../_lib/listings')
const { deleteUserImages } = require('../_lib/r2')

module.exports = route(['GET', 'PUT', 'DELETE'], async (req, res) => {
  const _id = toObjectId(req.query.id)
  if (!_id) return send(res, 404, { error: 'Listing not found' })

  const listings = (await getDb()).collection('listings')
  const existing = await listings.findOne({ _id })
  if (!existing) return send(res, 404, { error: 'Listing not found' })

  if (req.method === 'GET') return send(res, 200, serialize(existing))

  // PUT and DELETE: only the owner
  const user = await getUser(req)
  if (!user) return send(res, 401, { error: 'Sign in required' })
  if (existing.userRef !== user.uid) return send(res, 403, { error: 'This is not your listing' })

  if (req.method === 'DELETE') {
    await listings.deleteOne({ _id })
    await deleteUserImages(user.uid, existing.imgUrls).catch((error) =>
      console.error('Could not delete images from R2:', error)
    )
    return send(res, 200, { ok: true })
  }

  // PUT
  const { listing, error } = parseListing(req.body)
  if (error) return send(res, 400, { error })

  // `offer` turned off -> discountedPrice must disappear, so replace the fields instead of merging.
  const update = { $set: { ...listing, updatedAt: new Date() } }
  if (!listing.offer) update.$unset = { discountedPrice: '' }
  await listings.updateOne({ _id }, update)

  // Images removed during the edit are deleted from R2 (own uploads only).
  const removed = existing.imgUrls.filter((url) => !listing.imgUrls.includes(url))
  if (removed.length) {
    await deleteUserImages(user.uid, removed).catch((error) =>
      console.error('Could not delete images from R2:', error)
    )
  }

  return send(res, 200, { id: String(_id) })
})
