import { useEffect, useState } from "react"
import { useParams } from "react-router-dom"
import { fetchListings } from "../api"
import { toast } from "react-toastify"
import Spinner from "../components/Spinner"
import ListingItem from "../components/ListingItem"

function Category() {
   const [listings, setListings] = useState(null)
   const [loading, setLoading] = useState(true)
   const [lastFetchedListing, setLastFetchedListing] = useState(null)

   const params = useParams()

   useEffect(() => {
      const loadListings = async () => {
         try {
            const { listings, next } = await fetchListings({
               type: params.categoryName,
               limit: 10,
            })
            setLastFetchedListing(next) // cursor for "Load More", null when there is nothing more
            setListings(listings)
            setLoading(false)
         } catch (error) {
            toast.error("Could not fetch listings")
         }
      }

      loadListings()
   }, [params.categoryName])

   // Pagination / Load More after lastFetchedListing
   const onFetchMoreListings = async () => {
      try {
         const { listings, next } = await fetchListings({
            type: params.categoryName,
            limit: 10,
            before: lastFetchedListing,
         })
         setLastFetchedListing(next)
         setListings((prevState) => [...prevState, ...listings])
         setLoading(false)
      } catch (error) {
         toast.error("Could not fetch listings")
      }
   }

   return (
      <div className="category">
         <header>
            <p className="pageHeader">
               {params.categoryName === "rent"
                  ? "Places for rent"
                  : "Places for sale"}
            </p>
         </header>

         {loading ? (
            <Spinner />
         ) : listings && listings.length > 0 ? (
            <>
               <main>
                  <ul className="categoryListings">
                     {listings.map((listing) => (
                        <ListingItem
                           listing={listing.data}
                           id={listing.id}
                           key={listing.id}
                        />
                     ))}
                  </ul>
               </main>

               <br />
               <br />

               {/* Loading more listings */}
               {lastFetchedListing && (
                  <p className="loadMore" onClick={onFetchMoreListings}>
                     Load More
                  </p>
               )}
            </>
         ) : (
            <p>No listings for {params.categoryName}</p>
         )}
      </div>
   )
}

export default Category
