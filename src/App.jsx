import { Navigate, Route, Routes } from 'react-router-dom'
import './App.css'
import ClientOnly from './components/ClientOnly'
import OwnerOnly from './components/OwnerOnly'
import ProtectedRoute from './components/ProtectedRoute'
import ClaimTokenPage from './pages/ClaimTokenPage'
import ClientCardPage from './pages/ClientCardPage'
import LoginPage from './pages/LoginPage'
import OwnerPage from './pages/OwnerPage'

function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/login" replace />} />
      <Route path="/login" element={<LoginPage />} />
      <Route
        path="/owner"
        element={
          <ProtectedRoute>
            <OwnerOnly>
              <OwnerPage />
            </OwnerOnly>
          </ProtectedRoute>
        }
      />
      <Route
        path="/card"
        element={
          <ProtectedRoute>
            <ClientOnly>
              <ClientCardPage />
            </ClientOnly>
          </ProtectedRoute>
        }
      />
      <Route path="/claim/:token" element={<ClaimTokenPage />} />
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  )
}

export default App
