#!/usr/bin/env node
// One-off migration: Firestore (listings, users) -> MongoDB, Firebase Storage images -> Cloudflare R2.
//
//   node scripts/migrate-firestore-to-mongo.mjs --dry-run     show what would happen, change nothing
//   node scripts/migrate-firestore-to-mongo.mjs               migrate
//   node scripts/migrate-firestore-to-mongo.mjs --images <dir>  folder with exterior_N.jpeg / interior_N.jpeg
//
// Safe to run repeatedly: documents are matched by `legacyId` (listings) / `uid` (users) and an existing
// document is never overwritten, so edits made in the new app survive a re-run.
// The original Firebase Storage files are not downloadable any more (HTTP 402), so the images are re-uploaded
// from the original resource pack and matched by the file name that is still part of the old URLs.

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3'
import { initializeApp, cert } from 'firebase-admin/app'
import { getFirestore } from 'firebase-admin/firestore'
import mongo from '../api/_lib/mongo.js'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const args = process.argv.slice(2)
const DRY_RUN = args.includes('--dry-run')
const imagesDir =
  args[args.indexOf('--images') + 1] && args.includes('--images')
    ? args[args.indexOf('--images') + 1]
    : 'C:/Users/Michal/Downloads/house-marketplace-resources/house-images'

// Listings whose original photos were custom screenshots that no longer exist anywhere get these instead.
// (Photos from the resource pack that no other listing uses.)
const FALLBACK_IMAGES = ['exterior_3', 'interior_1', 'interior_8']

// ---- environment (.env, quotes stripped) ----
for (const line of fs.readFileSync(path.join(root, '.env'), 'utf8').split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
  if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2').trim()
}
for (const key of ['MONGODB_URI', 'FIREBASE_SERVICE_ACCOUNT', 'R2_ACCOUNT_ID', 'R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY', 'R2_BUCKET_NAME', 'R2_PUBLIC_URL']) {
  if (!process.env[key]) throw new Error(`${key} is missing in .env`)
}

const publicUrl = process.env.R2_PUBLIC_URL.replace(/\/$/, '')
const s3 = new S3Client({
  region: 'auto',
  endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
  credentials: { accessKeyId: process.env.R2_ACCESS_KEY_ID, secretAccessKey: process.env.R2_SECRET_ACCESS_KEY },
})

initializeApp({ credential: cert(JSON.parse(Buffer.from(process.env.FIREBASE_SERVICE_ACCOUNT, 'base64').toString('utf8'))) })
const firestore = getFirestore()

// ---- helpers ----
// Old URL: .../o/images%2F<uid>-<original name>-<uuid>?alt=media...  ->  "exterior_1" etc.
function originalImageName(url) {
  const decoded = decodeURIComponent(url)
  const m = decoded.match(/(exterior_\d+|interior_\d+)\.jpe?g/i)
  return m ? m[1] : null
}

const uploaded = new Map() // name -> public URL (each file is uploaded once per run)
async function uploadSeedImage(name) {
  if (uploaded.has(name)) return uploaded.get(name)
  const file = path.join(imagesDir, `${name}.jpeg`)
  if (!fs.existsSync(file)) throw new Error(`Image not found: ${file}`)
  const key = `house-marketplace/seed/${name}.jpeg`
  if (!DRY_RUN) {
    await s3.send(
      new PutObjectCommand({ Bucket: process.env.R2_BUCKET_NAME, Key: key, Body: fs.readFileSync(file), ContentType: 'image/jpeg' })
    )
  }
  const url = `${publicUrl}/${key}`
  uploaded.set(name, url)
  return url
}

const num = (v, fallback = 0) => (Number.isFinite(Number(v)) ? Number(v) : fallback)
const toDate = (t) => (t && typeof t.toDate === 'function' ? t.toDate() : new Date())

// ---- main ----
console.log(DRY_RUN ? '== DRY RUN: nothing will be written ==' : '== MIGRATING ==')
console.log('Images folder:', imagesDir)

const db = await mongo.getDb()
const listingsCol = db.collection('listings')
const usersCol = db.collection('users')

const listingSnap = await firestore.collection('listings').get()
const userSnap = await firestore.collection('users').get()
console.log(`Firestore: ${listingSnap.size} listings, ${userSnap.size} users\n`)

let inserted = 0
let skipped = 0
const fallbackQueue = [...FALLBACK_IMAGES]

for (const doc of listingSnap.docs) {
  const d = doc.data()

  // Map every old image to a re-uploaded file; screenshots that are not in the pack fall back to unused photos.
  const names = d.imgUrls.map((url) => originalImageName(url) ?? fallbackQueue.shift() ?? FALLBACK_IMAGES[0])
  const imgUrls = []
  for (const name of names) imgUrls.push(await uploadSeedImage(name))
  const replaced = d.imgUrls.filter((url) => !originalImageName(url)).length

  const offer = d.offer === true
  const listing = {
    legacyId: doc.id,
    type: d.type,
    name: d.name,
    bedrooms: num(d.bedrooms, 1),
    bathrooms: num(d.bathrooms, 1),
    parking: d.parking === true,
    furnished: d.furnished === true,
    location: d.location,
    geolocation: { lat: num(d.geolocation?.lat ?? d.latitude), lng: num(d.geolocation?.lng ?? d.longitude) },
    offer,
    regularPrice: num(d.regularPrice),
    imgUrls,
    userRef: d.userRef,
    createdAt: toDate(d.timestamp),
    updatedAt: toDate(d.timestamp),
  }
  if (offer) listing.discountedPrice = num(d.discountedPrice)

  const exists = await listingsCol.findOne({ legacyId: doc.id }, { projection: { _id: 1 } })
  if (exists) skipped++
  else {
    inserted++
    if (!DRY_RUN) await listingsCol.insertOne(listing)
  }
  console.log(
    `${exists ? 'exists ' : 'migrate'}  ${doc.id.slice(0, 8)}  ${d.name.padEnd(30)} images: ${names.join(', ')}` +
      (replaced ? `   (${replaced} lost screenshot(s) replaced by pack photos)` : '')
  )
}

let usersInserted = 0
let usersSkipped = 0
for (const doc of userSnap.docs) {
  const d = doc.data()
  const exists = await usersCol.findOne({ uid: doc.id }, { projection: { _id: 1 } })
  if (exists) usersSkipped++
  else {
    usersInserted++
    if (!DRY_RUN) {
      await usersCol.insertOne({ uid: doc.id, name: d.name ?? 'User', email: d.email ?? null, createdAt: toDate(d.timestamp) })
    }
  }
}

console.log(`\nListings: ${inserted} to insert, ${skipped} already present`)
console.log(`Users:    ${usersInserted} to insert, ${usersSkipped} already present`)
console.log(`Images:   ${uploaded.size} unique files ${DRY_RUN ? 'would be uploaded' : 'uploaded'} to R2 under house-marketplace/seed/`)

if (!DRY_RUN) {
  // Verify: counts and every image URL answers 200
  const totalListings = await listingsCol.countDocuments()
  const totalUsers = await usersCol.countDocuments()
  console.log(`\nMongoDB now holds ${totalListings} listings and ${totalUsers} users`)

  const all = await listingsCol.find({}, { projection: { imgUrls: 1 } }).toArray()
  const urls = [...new Set(all.flatMap((l) => l.imgUrls))]
  const bad = []
  for (const url of urls) {
    const res = await fetch(url)
    await res.arrayBuffer()
    if (!res.ok) bad.push(`${res.status} ${url}`)
  }
  console.log(bad.length ? `IMAGE CHECK FAILED:\n${bad.join('\n')}` : `Image check: all ${urls.length} URLs return 200`)
  process.exitCode = bad.length ? 1 : 0
}

process.exit(process.exitCode ?? 0)
