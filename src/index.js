import React from "react"
import ReactDOM from "react-dom/client"
import "./index.css"
import "./firebase.config" // initializes Firebase before any component calls getAuth()
import App from "./App"

const root = ReactDOM.createRoot(document.getElementById("root"))
root.render(<App />)
