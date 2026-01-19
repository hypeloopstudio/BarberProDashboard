import { BrowserRouter as Router, Routes, Route, Navigate, useNavigate } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import Login from './pages/Login'
import DashboardLayout from './layouts/DashboardLayout'
import DashboardHome from './pages/DashboardHome'
import Appointments from './pages/Appointments'
import Services from './pages/Services'
import Staff from './pages/Staff'
import LandingConfig from './pages/LandingConfig'

const ProtectedRoute = ({ children, allowedRoles }) => {
  const { user, role, loading, signOut } = useAuth()
  const navigate = useNavigate()

  if (loading) return <div className="min-h-screen flex items-center justify-center bg-background-dark text-primary">Loading...</div>
  if (!user) return <Navigate to="/login" />

  if (allowedRoles && !allowedRoles.includes(role)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background-dark p-4">
        <div className="bg-surface border border-surface-border rounded-2xl p-8 max-w-md text-center">
          <h2 className="text-2xl font-bold text-text-main mb-4">Acceso Denegado</h2>
          <p className="text-text-muted mb-2">
            Solo los administradores y barberos pueden acceder al Dashboard.
          </p>
          <p className="text-text-muted text-sm mb-6">
            Tu cuenta tiene el rol de <span className="font-semibold text-text-main capitalize">{role}</span>, que no tiene permisos para acceder a esta área.
          </p>
          <button
            onClick={async () => {
              await signOut()
              navigate('/login')
            }}
            className="bg-primary hover:bg-primary-hover text-white px-6 py-3 rounded-lg font-medium transition-colors"
          >
            Cerrar Sesión e Ir al Login
          </button>
        </div>
      </div>
    )
  }

  return children
}

function App() {
  return (
    <Router>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<Login />} />

          <Route path="/" element={
            <ProtectedRoute allowedRoles={['admin', 'barber']}>
              <DashboardLayout />
            </ProtectedRoute>
          }>
            <Route index element={<DashboardHome />} />
            <Route path="appointments" element={<Appointments />} />
            <Route path="services" element={<Services />} />

            <Route path="staff" element={
              <ProtectedRoute allowedRoles={['admin']}>
                <Staff />
              </ProtectedRoute>
            } />
            <Route path="config" element={
              <ProtectedRoute allowedRoles={['admin']}>
                <LandingConfig />
              </ProtectedRoute>
            } />
          </Route>
        </Routes>
      </AuthProvider>
    </Router>
  )
}

export default App
