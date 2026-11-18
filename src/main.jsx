import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import gsap from 'gsap'
import App from './App'
import { startHashSync } from './store'
import { findItem } from './content/writings'
import './styles.css'

// Animations follow wall-clock time even when frames drop (background tabs, low-power mode).
gsap.ticker.lagSmoothing(0)

startHashSync(findItem)

// Canvas textures draw text, so wait for the web fonts before the room is built.
const fontsReady = Promise.race([
  Promise.all([
    document.fonts.load('400 120px "Bodoni Moda"'),
    document.fonts.load('500 60px "Cormorant Garamond"'),
    document.fonts.load('italic 400 40px "Cormorant Garamond"'),
    document.fonts.load('500 30px Inter'),
  ]),
  new Promise((r) => setTimeout(r, 2500)),
]).catch(() => {})

fontsReady.then(() => {
  createRoot(document.getElementById('root')).render(
    <StrictMode>
      <App />
    </StrictMode>
  )
})
