// GET /api/users/:uid   public name + email (the Contact page needs it to write to the landlord)
// PUT /api/users/:uid   (that user only) change the display name

const { getDb } = require('../_lib/mongo')
const { getUser } = require('../_lib/auth')
const { route, send } = require('../_lib/http')

module.exports = route(['GET', 'PUT'], async (req, res) => {
  const { uid } = req.query
  if (typeof uid !== 'string' || !uid) return send(res, 404, { error: 'User not found' })

  const users = (await getDb()).collection('users')

  if (req.method === 'GET') {
    const found = await users.findOne({ uid })
    if (!found) return send(res, 404, { error: 'User not found' })
    return send(res, 200, { name: found.name, email: found.email })
  }

  // PUT
  const user = await getUser(req)
  if (!user) return send(res, 401, { error: 'Sign in required' })
  if (user.uid !== uid) return send(res, 403, { error: 'You can only change your own profile' })

  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : ''
  if (!name || name.length > 60) return send(res, 400, { error: 'name must be 1-60 characters' })

  await users.updateOne({ uid }, { $set: { name } })
  return send(res, 200, { name })
})
