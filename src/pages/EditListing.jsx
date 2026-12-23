import { useState, useEffect, useRef } from "react"
import { getAuth, onAuthStateChanged } from "firebase/auth"
import { fetchListing, updateListing, uploadImages } from "../api"
import { useNavigate, useParams } from "react-router-dom"
import Spinner from "../components/Spinner"
import { toast } from "react-toastify"

function EditListing() {
    // eslint-disable-next-line
   const [geolocationEnabled, setGeolocationEnabled] = useState(true)
   const [loading, setLoading] = useState(false)
   const [listing, setListing] = useState(false)
   const [formData, setFormData] = useState({
      type: "rent",
      name: "",
      bedrooms: 1,
      bathrooms: 1,
      parking: false,
      furnished: false,
      address: "",
      offer: false,
      regularPrice: 0,
      discountedPrice: 0,
      images: {},
      latitude: 0,
      longitude: 0,
   })

   const {
      type,
      name,
      bedrooms,
      bathrooms,
      parking,
      furnished,
      address,
      offer,
      regularPrice,
      discountedPrice,
      images,
      latitude,
      longitude,
   } = formData

   const auth = getAuth()
   const navigate = useNavigate()
   const params = useParams()
   const isMounted = useRef(true)

   // Redirect if listing is not users's
   useEffect(() => {
      if (listing && listing.userRef !== auth.currentUser.uid) {
         toast.error("You cannot edit that listing")
         navigate("/")
      }
      // eslint-disable-next-line
   }, [])

   // Fetch listing to edit - předvyplnění editu dle dat z databáze na základě id dokumentu
   useEffect(() => {
      setLoading(true)
      const loadListing = async () => {
         try {
            const { data } = await fetchListing(params.listingId)

            if (auth.currentUser && data.userRef !== auth.currentUser.uid) {
               toast.error("You cannot edit that listing")
               navigate("/")
               return
            }

            setListing(data)
            setFormData({
               ...data,
               address: data.location, // doplnění
               latitude: data.geolocation?.lat ?? 0,
               longitude: data.geolocation?.lng ?? 0,
            })
            setLoading(false)
         } catch (error) {
            navigate("/")
            toast.error("Listing does not exist")
         }
      }

      loadListing()
      // eslint-disable-next-line react-hooks/exhaustive-deps
   }, [params.listingId, navigate])

   // Sets userRef to logged in user
   useEffect(() => {
      if (isMounted) {
         onAuthStateChanged(auth, (user) => {
            if (user) {
               setFormData({ ...formData, userRef: user.uid }) // do formData se přidá kolonka userRef s ID přihlášeného uživatele
            } else {
               navigate("/sign-in")
            }
         })
      }

      return () => {
         // cleanUp function
         isMounted.current = false
      }
      // eslint-disable-next-line react-hooks/exhaustive-deps
   }, [isMounted])

   const onSubmit = async (e) => {
      e.preventDefault()

      setLoading(true)

      // Checks
      if (discountedPrice >= regularPrice) {
         setLoading(false)
         toast.error("Discounted price needs to be less than regular price")
         return
      }

      if (images.length > 6) {
         setLoading(false)
         toast.error("Max 6 images")
         return
      }

      // Geolocation
      let geolocation = {}
      let location

      if (geolocationEnabled) {
         const response = await fetch(
            `https://maps.googleapis.com/maps/api/geocode/json?address=${address}&key=${process.env.REACT_APP_GEOCODE_API_KEY}`
         )

         const data = await response.json()

         geolocation.lat = data.results[0]?.geometry.location.lat ?? 0
         geolocation.lng = data.results[0]?.geometry.location.lng ?? 0

         location =
            data.status === "ZERO_RESULTS"
               ? undefined
               : data.results[0]?.formatted_address

         if (location === undefined || location.includes("undefined")) {
            setLoading(false)
            toast.error("Please enter a correct address")
            return
         }
      } else {
         geolocation.lat = latitude
         geolocation.lng = longitude
      }

      // Upload images straight to Cloudflare R2
      let imgUrls
      try {
         imgUrls = await uploadImages(images)
      } catch (error) {
         setLoading(false)
         toast.error(error.message || "Images not uploaded")
         return
      }

      // Update the listing in MongoDB (only the owner is allowed, checked on the server)
      const payload = {
         type,
         name,
         bedrooms,
         bathrooms,
         parking,
         furnished,
         location: address,
         geolocation,
         offer,
         regularPrice,
         imgUrls,
      }
      if (offer) payload.discountedPrice = discountedPrice

      try {
         await updateListing(params.listingId, payload)
      } catch (error) {
         setLoading(false)
         toast.error(error.message || "Could not save listing")
         return
      }

      setLoading(false)
      toast.success("Listing saved")
      navigate(`/category/${type}/${params.listingId}`)
   }

   const onMutate = (e) => {
      let boolean = null

      if (e.target.value === "true") {
         boolean = true
      }
      if (e.target.value === "false") {
         boolean = false
      }

      // Files
      if (e.target.files) {
         setFormData((prevState) => ({
            ...prevState,
            images: e.target.files,
         }))
      }

      // Text/Booleans/Numbers
      if (!e.target.files) {
         setFormData((prevState) => ({
            ...prevState,
            [e.target.id]: boolean ?? e.target.value, // pokud je hodnota null/undefined (není true/false), tak se použije hodnota napravo (text fields etc.)
         }))
      }
   }

   if (loading) {
      return <Spinner />
   }

   return (
      <div className="profile">
         <header>
            <p className="pageHeader">Edit a Listing</p>
         </header>

         <main>
            <form onSubmit={onSubmit}>
               <label className="formLabel">Sell / Rent</label>
               <div className="formButtons">
                  <button
                     type="button"
                     className={
                        type === "sale" ? "formButtonActive" : "formButton"
                     }
                     id="type"
                     value="sale"
                     onClick={onMutate}
                  >
                     Sell
                  </button>
                  <button
                     type="button"
                     className={
                        type === "rent" ? "formButtonActive" : "formButton"
                     }
                     id="type"
                     value="rent"
                     onClick={onMutate}
                  >
                     Rent
                  </button>
               </div>

               <label className="formLabel">Name</label>
               <input
                  className="formInputName"
                  type="text"
                  id="name"
                  value={name}
                  onChange={onMutate}
                  maxLength="32"
                  minLength="10"
                  required
               />

               <div className="formRooms flex">
                  <div>
                     <label className="formLabel">Bedrooms</label>
                     <input
                        className="formInputSmall"
                        type="number"
                        id="bedrooms"
                        value={bedrooms}
                        onChange={onMutate}
                        min="1"
                        max="50"
                        required
                     />
                  </div>
                  <div>
                     <label className="formLabel">Bathrooms</label>
                     <input
                        className="formInputSmall"
                        type="number"
                        id="bathrooms"
                        value={bathrooms}
                        onChange={onMutate}
                        min="1"
                        max="50"
                        required
                     />
                  </div>
               </div>

               <label>Parking spot</label>
               <div className="formButtons">
                  <button
                     className={parking ? "formButtonActive" : "formButton"}
                     type="button"
                     id="parking"
                     value={true}
                     onClick={onMutate}
                     min="1"
                     max="50"
                  >
                     Yes
                  </button>
                  <button
                     className={
                        !parking && parking !== null
                           ? "formButtonActive"
                           : "formButton"
                     }
                     type="button"
                     id="parking"
                     value={false}
                     onClick={onMutate}
                  >
                     No
                  </button>
               </div>

               <label className="formLabel">Furnished</label>
               <div className="formButtons">
                  <button
                     className={furnished ? "formButtonActive" : "formButton"}
                     type="button"
                     id="furnished"
                     value={true}
                     onClick={onMutate}
                  >
                     Yes
                  </button>
                  <button
                     className={
                        !furnished && furnished !== null
                           ? "formButtonActive"
                           : "formButton"
                     }
                     type="button"
                     id="furnished"
                     value={false}
                     onClick={onMutate}
                  >
                     No
                  </button>
               </div>

               <label className="formLabel">Address</label>
               <textarea
                  className="formInputAddress"
                  type="text"
                  id="address"
                  value={address}
                  onChange={onMutate}
                  required
               />

               {!geolocationEnabled && (
                  <div className="formLatLng flex">
                     <div>
                        <label className="formLabel">Latitude</label>
                        <input
                           className="formInputSmall"
                           type="number"
                           id="latitude"
                           value={latitude}
                           onChange={onMutate}
                           required
                        />
                     </div>
                     <div>
                        <label className="formLabel">Longitude</label>
                        <input
                           className="formInputSmall"
                           type="number"
                           id="longitude"
                           value={longitude}
                           onChange={onMutate}
                           required
                        />
                     </div>
                  </div>
               )}

               <label className="formLabel">Offer</label>
               <div className="formButtons">
                  <button
                     className={offer ? "formButtonActive" : "formButton"}
                     type="button"
                     id="offer"
                     value={true}
                     onClick={onMutate}
                  >
                     Yes
                  </button>
                  <button
                     className={
                        !offer && offer !== null
                           ? "formButtonActive"
                           : "formButton"
                     }
                     type="button"
                     id="offer"
                     value={false}
                     onClick={onMutate}
                  >
                     No
                  </button>
               </div>

               <label className="formLabel">Regular Price</label>
               <div className="formPriceDiv">
                  <input
                     className="formInputSmall"
                     type="number"
                     id="regularPrice"
                     value={regularPrice}
                     onChange={onMutate}
                     min="50"
                     max="750000000"
                     required
                  />
                  {type === "rent" && (
                     <p className="formPriceText">$ / Month</p>
                  )}
               </div>

               {offer && (
                  <>
                     <label className="formLabel">Discounted Price</label>
                     <input
                        className="formInputSmall"
                        type="number"
                        id="discountedPrice"
                        value={discountedPrice}
                        onChange={onMutate}
                        min="50"
                        max="750000000"
                        required={offer}
                     />
                  </>
               )}

               <label className="formLabel">Images</label>
               <p className="imagesInfo">
                  The first image will be the cover (max 6).
               </p>
               <input
                  className="formInputFile"
                  type="file"
                  id="images"
                  onChange={onMutate}
                  max="6"
                  accept=".jpg,.png,.jpeg"
                  multiple // for multiple inputs allowed
                  required
               />
               <button
                  type="submit" // pro odeslání formuláře, ostatní jsou type="button"
                  className="primaryButton createListingButton"
               >
                  Edit Listing
               </button>
            </form>
         </main>
      </div>
   )
}

export default EditListing
