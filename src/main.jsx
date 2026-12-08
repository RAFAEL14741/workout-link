import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import './index.css'
import Coach from './pages/Coach.jsx'
import ClientPage from './pages/ClientPage.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '')}>
      <Routes>
        <Route path="/" element={<Navigate to="/coach" replace />} />
        <Route path="/coach" element={<Coach />} />
        <Route path="/w/:slug" element={<ClientPage />} />
        <Route path="*" element={<Navigate to="/coach" replace />} />
      </Routes>
    </BrowserRouter>
  </StrictMode>,
)
