# House Marketplace

A React project from the React Front To Back 2022 course, extended with its own serverless backend:

- **Frontend:** React (Create React App), deployed on Vercel
- **API:** Vercel serverless functions in `api/` (listings, users, presigned image uploads)
- **Data:** MongoDB Atlas
- **Images:** Cloudflare R2 (the browser uploads straight to R2 through a presigned URL)
- **Sign-in:** Firebase Authentication (email/password and Google); the API verifies the Firebase ID token

## Usage

- Create offer
- Contact Landlord
- Register
- Log-in
- Google OAuth
- Listings and users are stored in MongoDB, images in Cloudflare R2

### Geolocation

The listings use Google geocoding to get the coords from the address field. You need to either rename .env.example to .env and add your Google Geocode API key OR in the **CreateListing.jsx** file you can set **geolocationEnabled** to "false" and it will add a lat/lng field to the form.

### Environment variables

Copy `.env.example` to `.env` and fill it in (never commit `.env`). On Vercel add the same variables **without quotes**.

### Run

`npm start` only serves the frontend. To run the frontend together with the `/api` functions use the Vercel CLI:

```bash
npx vercel dev
```

### Migrating the old Firebase data

`node scripts/migrate-firestore-to-mongo.mjs --dry-run` shows what would be copied from Firestore, then run it without the flag. It is idempotent and never overwrites existing documents.
