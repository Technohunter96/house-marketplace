import { useState, useEffect } from "react"
import { useNavigate } from "react-router-dom"
import { fetchListings } from "../api"
import { Navigation, Pagination, Scrollbar, A11y } from "swiper/modules"
import { Swiper, SwiperSlide } from "swiper/react"
// Import Swiper styles
import "swiper/css"
import "swiper/css/navigation"
import "swiper/css/pagination"
import "swiper/css/scrollbar"
import Spinner from "./Spinner"

function Slider() {
   const [loading, setLoading] = useState(true)
   const [listings, setListings] = useState(null)

   const navigate = useNavigate()

   useEffect(() => {
      const loadListings = async () => {
         try {
            const { listings } = await fetchListings({ limit: 5 })
            setListings(listings)
         } catch (error) {
            setListings([])
         }
         setLoading(false)
      }

      loadListings()
   }, [])

   if (loading) {
      return <Spinner />
   }

   if (listings.length === 0) {
      return <></>
   }

   return (
      listings && (
         <>
            <p className="exploreHeading">Recommended</p>

            <Swiper slidesPerView={1} pagination={{ clickable: true }}>
               {listings.map(({ data, id }) => (
                  <SwiperSlide
                     key={id}
                     onClick={() => navigate(`/category/${data.type}/${id}`)}
                  >
                     <div
                        style={{
                           background: `url(${data.imgUrls[1] ?? data.imgUrls[0]}) center no-repeat`,
                           backgroundSize: "cover",
                           minHeight: "28rem",
                        }}
                        className="swiperSlideDiv"
                     >
                        <p className="swiperSlideText">{data.name}</p>
                        <p className="swiperSlidePrice">
                           ${data.discountedPrice ?? data.regularPrice}{" "}
                           {data.type === "rent" && "/ month"}
                        </p>
                     </div>
                  </SwiperSlide>
               ))}
            </Swiper>
         </>
      )
   )
}

export default Slider
