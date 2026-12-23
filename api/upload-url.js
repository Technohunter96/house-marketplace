// POST /api/upload-url   (signed in)
// body: { fileName, contentType, size }  ->  { uploadUrl, publicUrl }
// The browser then PUTs the file straight to uploadUrl (R2) with the same Content-Type header.

const { getUser } = require('./_lib/auth')
const { route, send } = require('./_lib/http')
const { createUploadUrl, validateUpload } = require('./_lib/r2')

module.exports = route(['POST'], async (req, res) => {
  const user = await getUser(req)
  if (!user) return send(res, 401, { error: 'Sign in required' })

  const { fileName, contentType, size } = req.body || {}
  const error = validateUpload({ fileName, contentType, size })
  if (error) return send(res, 400, { error })

  const { uploadUrl, publicUrl } = await createUploadUrl(user.uid, { fileName, contentType })
  return send(res, 200, { uploadUrl, publicUrl })
})
