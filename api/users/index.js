// POST /api/users   (signed in)
// Creates the profile document for the signed-in user (after sign-up or the first Google sign-in).
// If it already exists nothing is overwritten, so a later Google sign-in never resets a changed name.

const { getDb } = require('../_lib/mongo')
const { getUser } = require('../_lib/auth')
const { route, send } = require('../_lib/http')

module.exports = route(['POST'], async (req, res) => {
  const user = await getUser(req)
  if (!user) return send(res, 401, { error: 'Sign in required' })

  const requested = typeof req.body?.name === 'string' ? req.body.name.trim() : ''
  const name = (requested || user.name || (user.email || '').split('@')[0] || 'User').slice(0, 60)

  const users = (await getDb()).collection('users')
  await users.updateOne(
    { uid: user.uid },
    { $setOnInsert: { uid: user.uid, name, email: user.email || null, createdAt: new Date() } },
    { upsert: true }
  )

  const saved = await users.findOne({ uid: user.uid })
  return send(res, 200, { name: saved.name, email: saved.email })
})
