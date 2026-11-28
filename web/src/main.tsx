import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { Landing } from './Landing'
import './style.css'

const screen = window.location.pathname.replace(/\/$/, '') === '/app' ? <App /> : <Landing />

createRoot(document.getElementById('root')!).render(<StrictMode>{screen}</StrictMode>)
