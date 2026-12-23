// Validation and serialization of listings. Limits mirror the constraints of the create/edit forms.

const { isAppImageUrl } = require('./r2')

const isInt = (v, min, max) => Number.isInteger(v) && v >= min && v <= max
const isNum = (v, min, max) => typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max

// Turns the request body into a clean listing document, or returns { error }.
// `userRef` and `createdAt` are never taken from the client.
function parseListing(body) {
  if (!body || typeof body !== 'object') return { error: 'Body must be a JSON object' }

  // The forms send numbers as strings (inputs), so coerce before validating.
  const bedrooms = Number(body.bedrooms)
  const bathrooms = Number(body.bathrooms)
  const regularPrice = Number(body.regularPrice)
  const offer = body.offer === true
  const discountedPrice = offer ? Number(body.discountedPrice) : undefined
  const lat = Number(body.geolocation?.lat ?? 0)
  const lng = Number(body.geolocation?.lng ?? 0)

  if (body.type !== 'rent' && body.type !== 'sale') return { error: 'type must be "rent" or "sale"' }
  if (typeof body.name !== 'string' || body.name.length < 10 || body.name.length > 32) {
    return { error: 'name must be 10-32 characters' }
  }
  if (!isInt(bedrooms, 1, 50)) return { error: 'bedrooms must be 1-50' }
  if (!isInt(bathrooms, 1, 50)) return { error: 'bathrooms must be 1-50' }
  if (typeof body.location !== 'string' || !body.location.trim() || body.location.length > 300) {
    return { error: 'location is required' }
  }
  if (!isNum(regularPrice, 50, 750000000)) return { error: 'regularPrice must be 50-750000000' }
  if (offer) {
    if (!isNum(discountedPrice, 50, 750000000)) return { error: 'discountedPrice must be 50-750000000' }
    if (discountedPrice >= regularPrice) return { error: 'discountedPrice must be lower than regularPrice' }
  }
  if (!isNum(lat, -90, 90) || !isNum(lng, -180, 180)) return { error: 'geolocation is out of range' }
  if (!Array.isArray(body.imgUrls) || body.imgUrls.length < 1 || body.imgUrls.length > 6) {
    return { error: 'imgUrls must contain 1-6 images' }
  }
  if (!body.imgUrls.every(isAppImageUrl)) return { error: 'imgUrls must point to uploaded images' }

  const listing = {
    type: body.type,
    name: body.name,
    bedrooms,
    bathrooms,
    parking: body.parking === true,
    furnished: body.furnished === true,
    location: body.location.trim(),
    geolocation: { lat, lng },
    offer,
    regularPrice,
    imgUrls: body.imgUrls,
  }
  if (offer) listing.discountedPrice = discountedPrice

  return { listing }
}

// Shape the frontend already expects ({ id, data }), with the Mongo-only fields removed.
function serialize(doc) {
  const { _id, legacyId, createdAt, updatedAt, ...data } = doc
  return { id: String(_id), data: { ...data, timestamp: createdAt } }
}

module.exports = { parseListing, serialize }
