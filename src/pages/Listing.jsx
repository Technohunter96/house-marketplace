import { useState, useEffect } from "react"
import { Link, useNavigate, useParams } from "react-router-dom"
import { MapContainer, Marker, Popup, TileLayer } from "react-leaflet"
import { Navigation, Pagination, Scrollbar, A11y } from "swiper/modules"
import { Swiper, SwiperSlide } from "swiper/react"
// Import Swiper styles
import "swiper/css"
import "swiper/css/navigation"
import "swiper/css/pagination"
import "swiper/css/scrollbar"
import { getAuth } from "firebase/auth"
import { toast } from "react-toastify"
import { fetchListing } from "../api"
import Spinner from "../components/Spinner"
import shareIcon from "../assets/svg/shareIcon.svg"

function Listing() {
   const [listing, setListing] = useState(null)
   const [loading, setLoading] = useState(true)
   const [shareLinkCopied, setShareLinkCopied] = useState(false)

   const navigate = useNavigate()
   const params = useParams()
   const auth = getAuth()

   // získám dokument na který jsem kliknul (dle id z params) z databáze s daty, které obsahuje a tyto data se nahrajou do listing
   useEffect(() => {
      const loadListing = async () => {
         try {
            const { data } = await fetchListing(params.listingId)
            setListing(data)
            setLoading(false)
         } catch (error) {
            toast.error("Listing not found")
            navigate("/")
         }
      }

      loadListing()
   }, [navigate, params.listingId])

   if (loading) {
      return <Spinner />
   }

   return (
      <main>
         {/* Slider - Swiper */}
         <Swiper
            slidesPerView={1}
            navigation
            pagination={{ clickable: true }}
            scrollbar={{ draggable: true }}
            modules={[Navigation, Pagination, Scrollbar, A11y]}
         >
            {listing.imgUrls.map((url, index) => (
               <SwiperSlide key={index}>
                  <div
                     style={{
                        background: `url(${listing.imgUrls[index]}) center no-repeat`,
                        backgroundSize: "cover",
                        minHeight: "30rem",
                     }}
                     className="swiperSlideDiv"
                  ></div>
               </SwiperSlide>
            ))}
         </Swiper>

         <div
            className="shareIconDiv"
            onClick={() => {
               navigator.clipboard.writeText(window.location.href) // zkopíruje link
               setShareLinkCopied(true)
               setTimeout(() => {
                  setShareLinkCopied(false)
               }, 2000)
            }}
         >
            <img src={shareIcon} alt="" />
         </div>

         {shareLinkCopied && <p className="linkCopied">Link Copied!</p>}

         <div className="listingDetails">
            <p className="listingName">
               {listing.name} - $
               {listing.offer
                  ? listing.discountedPrice
                       .toString()
                       .replace(/\B(?=(\d{3})+(?!\d))/g, ",")
                  : listing.regularPrice
                       .toString()
                       .replace(/\B(?=(\d{3})+(?!\d))/g, ",")}
            </p>

            <p className="listingLocation">{listing.location}</p>

            <p className="listingType">
               For {listing.type === "rent" ? "Rent" : "Sale"}
            </p>
            {listing.offer && (
               <p className="discountPrice">
                  ${listing.regularPrice - listing.discountedPrice} discount
               </p>
            )}

            <ul className="listingDetailsList">
               <li>
                  {listing.bedrooms > 1
                     ? `${listing.bedrooms} Bedrooms`
                     : "1 Bedroom"}
               </li>
               <li>
                  {listing.bathrooms > 1
                     ? `${listing.bathrooms} Bathrooms`
                     : "1 Bathroom"}
               </li>
               <li>{listing.parking && "Parking Spot"}</li>
               <li>{listing.furnished && "Furnished"}</li>
            </ul>

            <p className="listingLocationTitle">Location</p>

            {/* Map - https://leafletjs.com/examples/quick-start/*/}
            <div className="leafletContainer">
               <MapContainer
                  style={{ height: "100%", width: "100%" }}
                  center={[listing.geolocation.lat, listing.geolocation.lng]}
                  zoom={13}
                  scrollWheelZoom={false}
               >
                  <TileLayer
                     attribution='&copy; <a href="http://osm.org/copyright">OpenStreetMap</a> contributors'
                     url="https://{s}.tile.openstreetmap.de/tiles/osmde/{z}/{x}/{y}.png"
                  />

                  <Marker
                     position={[
                        listing.geolocation.lat,
                        listing.geolocation.lng,
                     ]}
                  >
                     <Popup>{listing.location}</Popup>
                  </Marker>
               </MapContainer>
            </div>

            {/* Contact landlord link will pop up if u are not owner */}
            {auth.currentUser?.uid !== listing.userRef && (
               <Link
                  to={`/contact/${listing.userRef}?listingName=${listing.name}`}
                  className="primaryButton"
               >
                  Contact Landlord
               </Link>
            )}
         </div>
      </main>
   )
}

export default Listing
