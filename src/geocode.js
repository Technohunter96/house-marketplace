// Address -> coordinates with OpenStreetMap Nominatim (free, no API key, same data as the map on the listing page).
// Returns { lat, lng }, or null when the address is not found. Fine for a demo; Nominatim's usage policy
// allows about one request per second, which a "create listing" form stays far below.

export async function geocodeAddress(address) {
   try {
      const res = await fetch(
         `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=${encodeURIComponent(address)}`,
         { headers: { Accept: "application/json" } }
      )
      if (!res.ok) return null

      const [first] = await res.json()
      return first ? { lat: Number(first.lat), lng: Number(first.lon) } : null
   } catch (error) {
      return null
   }
}
