import { useState, useEffect } from "react"
import { useParams, useSearchParams } from "react-router-dom"
import { fetchUser } from "../api"
import { toast } from "react-toastify"

function Contact() {
   const [message, setMessage] = useState("")
   const [landlord, setLandlord] = useState(null)
   // eslint-disable-next-line
   const [searchParams, setSearchParams] = useSearchParams()

   const params = useParams()

   useEffect(() => {
      const getLandlord = async () => {
         try {
            setLandlord(await fetchUser(params.landlordId))
         } catch (error) {
            toast.error("Could not get landlord data")
         }
      }

      getLandlord()
   }, [params.landlordId])

   const onChange = (e) => setMessage(e.target.value)

   return (
      <div className="pageContainer">
         <header>
            <p className="pageHeader">Contact Landlord</p>
         </header>

         {landlord !== null && (
            <main>
               <div className="contactLandlord">
                  <p className="landlordName">Contact {landlord?.name}</p>
               </div>

               <form className="messageForm">
                  <div className="messageDiv">
                     <label htmlFor="message" className="messageLabel">
                        Message
                     </label>
                     <textarea
                        name="message"
                        id="message"
                        className="textarea"
                        value={message}
                        onChange={onChange}
                     ></textarea>
                  </div>

                  {/* searchParams.get("listingName") vytáhne z odkazu jméno inzerátu, které jsme tam vložili do Linku v Listing.jsx a do body zprávy se vloží automaticky zpráva z textboxu a po kliknutí se mi vše přepřipraví do emailu (defaultní na zařízení)*/}
                  <a
                     href={`mailto:${landlord.email}?Subject=${searchParams.get(
                        "listingName"
                     )}&body=${message}`}
                  >
                     <button type="button" className="primaryButton">
                        Send Message
                     </button>
                  </a>
               </form>
            </main>
         )}
      </div>
   )
}

export default Contact
