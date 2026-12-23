// Cloudflare R2 (S3-compatible) helpers. Pattern ported from the DevStash app (src/lib/r2.ts).
// Browsers upload straight to R2 through a presigned URL, which avoids Vercel's 4.5 MB request body limit.

const { S3Client, PutObjectCommand, DeleteObjectCommand } = require('@aws-sdk/client-s3')
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner')

const PREFIX = 'house-marketplace'
const IMAGE_MAX_SIZE = 5 * 1024 * 1024 // 5 MB
const IMAGE_TYPES = { 'image/jpeg': ['.jpg', '.jpeg'], 'image/png': ['.png'] }

function getClient() {
  const { R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY } = process.env
  if (!R2_ACCOUNT_ID || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY) {
    throw new Error('R2 credentials are not configured')
  }
  return new S3Client({
    region: 'auto',
    endpoint: `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId: R2_ACCESS_KEY_ID, secretAccessKey: R2_SECRET_ACCESS_KEY },
  })
}

function getBucket() {
  if (!process.env.R2_BUCKET_NAME) throw new Error('R2_BUCKET_NAME is not configured')
  return process.env.R2_BUCKET_NAME
}

function getPublicUrl() {
  if (!process.env.R2_PUBLIC_URL) throw new Error('R2_PUBLIC_URL is not configured')
  return process.env.R2_PUBLIC_URL.replace(/\/$/, '')
}

function getExtension(fileName) {
  const dot = fileName.lastIndexOf('.')
  return dot === -1 ? '' : fileName.slice(dot).toLowerCase()
}

// Returns an error message, or null when the upload request is acceptable.
function validateUpload({ fileName, contentType, size }) {
  if (typeof fileName !== 'string' || !fileName) return 'fileName is required'
  if (!IMAGE_TYPES[contentType]) return 'Only JPG and PNG images are allowed'
  if (!IMAGE_TYPES[contentType].includes(getExtension(fileName))) return 'File extension does not match its type'
  if (!Number.isFinite(size) || size <= 0) return 'size is required'
  if (size > IMAGE_MAX_SIZE) return `Image exceeds ${IMAGE_MAX_SIZE / (1024 * 1024)} MB limit`
  return null
}

// house-marketplace/<uid>/<timestamp>-<random>-<safe name>.<ext>
function generateKey(uid, fileName) {
  const random = Math.random().toString(36).slice(2, 8)
  const safeName = fileName
    .replace(/\.[^.]+$/, '')
    .replace(/[^a-zA-Z0-9-_]/g, '_')
    .slice(0, 50)
  return `${PREFIX}/${uid}/${Date.now()}-${random}-${safeName}${getExtension(fileName)}`
}

// Presigned PUT URL (valid 5 minutes) plus the public URL the file will have afterwards.
async function createUploadUrl(uid, { fileName, contentType }) {
  const key = generateKey(uid, fileName)
  const uploadUrl = await getSignedUrl(
    getClient(),
    new PutObjectCommand({ Bucket: getBucket(), Key: key, ContentType: contentType }),
    { expiresIn: 300 }
  )
  return { uploadUrl, publicUrl: `${getPublicUrl()}/${key}`, key }
}

// An image URL is accepted on a listing only when it points into this app's folder of our bucket.
function isAppImageUrl(url) {
  return typeof url === 'string' && url.startsWith(`${getPublicUrl()}/${PREFIX}/`)
}

// Deletes images uploaded by the given user. Shared seed images and other users' files are never touched.
async function deleteUserImages(uid, urls) {
  const base = `${getPublicUrl()}/${PREFIX}/${uid}/`
  const own = urls.filter((url) => typeof url === 'string' && url.startsWith(base))
  const client = getClient()
  await Promise.all(
    own.map((url) =>
      client.send(
        new DeleteObjectCommand({ Bucket: getBucket(), Key: url.slice(getPublicUrl().length + 1) })
      )
    )
  )
  return own.length
}

module.exports = { createUploadUrl, validateUpload, isAppImageUrl, deleteUserImages, IMAGE_MAX_SIZE }
