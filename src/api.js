// Thin client for the /api serverless functions (MongoDB + Cloudflare R2).
// Firebase Auth still handles sign-in; its ID token authorizes the requests that change data.

import { getAuth } from "firebase/auth"

async function request(path, { method = "GET", body, auth = false } = {}) {
   const headers = {}
   if (body !== undefined) headers["Content-Type"] = "application/json"

   if (auth) {
      const user = getAuth().currentUser
      if (!user) throw new Error("Please sign in first")
      headers.Authorization = `Bearer ${await user.getIdToken()}`
   }

   const res = await fetch(`/api${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
   })

   const data = await res.json().catch(() => null)
   if (!res.ok) {
      const error = new Error(data?.error || `Request failed (${res.status})`)
      error.status = res.status
      throw error
   }
   return data
}

// ---- Listings ----

// params: { type, offer, userRef, limit, before } -> { listings: [{ id, data }], next }
export function fetchListings(params = {}) {
   const query = new URLSearchParams()
   Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== "") query.set(key, value)
   })
   return request(`/listings?${query}`)
}

// -> { id, data }
export const fetchListing = (id) => request(`/listings/${id}`)

export const createListing = (listing) =>
   request("/listings", { method: "POST", body: listing, auth: true })

export const updateListing = (id, listing) =>
   request(`/listings/${id}`, { method: "PUT", body: listing, auth: true })

export const deleteListing = (id) =>
   request(`/listings/${id}`, { method: "DELETE", auth: true })

// ---- Users ----

// Creates the profile document if it does not exist yet (never overwrites an existing one).
export const ensureUserProfile = (name) =>
   request("/users", { method: "POST", body: { name }, auth: true })

export const fetchUser = (uid) => request(`/users/${uid}`)

export const updateUserName = (uid, name) =>
   request(`/users/${uid}`, { method: "PUT", body: { name }, auth: true })

// ---- Images ----

// Uploads one image straight to Cloudflare R2 and returns its public URL.
export async function uploadImage(file) {
   const { uploadUrl, publicUrl } = await request("/upload-url", {
      method: "POST",
      body: { fileName: file.name, contentType: file.type, size: file.size },
      auth: true,
   })

   const res = await fetch(uploadUrl, {
      method: "PUT",
      headers: { "Content-Type": file.type },
      body: file,
   })
   if (!res.ok) throw new Error(`Upload of ${file.name} failed`)

   return publicUrl
}

export const uploadImages = (files) => Promise.all([...files].map(uploadImage))
