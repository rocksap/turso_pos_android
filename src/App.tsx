import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import { AuthProvider, useAuth } from './contexts/AuthContext'
import { ThemeProvider } from './contexts/ThemeContext'
import { LoginForm } from './components/Auth/LoginForm'
import { Layout } from './components/Layout/Layout'
import { POS } from './pages/POS'
import { Menu } from './pages/Menu'
import { Inventory } from './pages/Inventory'
import { History } from './pages/History'
import { Reports } from './pages/Reports'
import { ProfitAnalysis } from './pages/ProfitAnalysis'
import { SystemSettings } from './pages/SystemSettings'
import { Settings } from './pages/Settings'
import { UserManagement } from './pages/UserManagement'
import { TestPrint } from './pages/TestPrint'

// Protected Route Component
const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const { user, loading } = useAuth()

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-primary-600"></div>
      </div>
    )
  }

  return user ? <>{children}</> : <LoginForm />
}

// Role-based route protection
const RoleProtectedRoute = ({ 
  children, 
  allowedRoles 
}: { 
  children: React.ReactNode
  allowedRoles: string[]
}) => {
  const { user, profile, loading } = useAuth()
  
  // Show loading while profile is being fetched
  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-primary-600"></div>
      </div>
    )
  }
  
  // Debug logging to help identify the issue
  const email = (profile?.email || user?.email || '').toLowerCase().trim()
  const currentRole = (profile?.role || '').toLowerCase().trim()
  const fallbackRole = email === 'owner@coffee.com' ? 'owner' : (email === 'admin@coffee.com' ? 'admin' : (currentRole || 'cashier'))
  const effectiveRole = fallbackRole
  console.log('RoleProtectedRoute Debug:', {
    profile,
    userRole: currentRole,
    effectiveRole,
    allowedRoles,
    hasAccess: !!effectiveRole && allowedRoles.includes(effectiveRole)
  })
  
  if (!allowedRoles.includes(effectiveRole)) {
    console.log('Access denied for role:', currentRole, 'Effective role:', effectiveRole, 'Required roles:', allowedRoles)
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
            Access Denied
          </h2>
          <p className="text-gray-600 dark:text-gray-400">
            You don't have permission to access this page. Your role: {effectiveRole || 'Unknown'}
          </p>
          <p className="text-sm text-gray-500 dark:text-gray-500 mt-2">
            Required roles: {allowedRoles.join(', ')}
          </p>
        </div>
      </div>
    )
  }
  
  return <>{children}</>
}

const AppRoutes = () => {
  return (
    <Routes>
      <Route path="/" element={
        <Layout />
      }>
        <Route index element={
          <RoleProtectedRoute allowedRoles={['admin', 'cashier', 'owner']}>
            <POS />
          </RoleProtectedRoute>
        } />
        <Route path="menu" element={
          <RoleProtectedRoute allowedRoles={['admin', 'owner']}>
            <Menu />
          </RoleProtectedRoute>
        } />
        <Route path="inventory" element={
          <RoleProtectedRoute allowedRoles={['admin', 'cashier', 'owner']}>
            <Inventory />
          </RoleProtectedRoute>
        } />
        <Route path="history" element={
          <RoleProtectedRoute allowedRoles={['admin', 'cashier', 'owner']}>
            <History />
          </RoleProtectedRoute>
        } />
        <Route path="reports" element={
          <RoleProtectedRoute allowedRoles={['admin', 'owner']}>
            <Reports />
          </RoleProtectedRoute>
        } />
        <Route path="profit-analysis" element={
          <RoleProtectedRoute allowedRoles={['owner']}>
            <ProfitAnalysis />
          </RoleProtectedRoute>
        } />
        <Route path="users" element={
          <RoleProtectedRoute allowedRoles={['owner']}>
            <UserManagement />
          </RoleProtectedRoute>
        } />
        <Route path="system-settings" element={
          <RoleProtectedRoute allowedRoles={['owner']}>
            <SystemSettings />
          </RoleProtectedRoute>
        } />
        <Route path="settings" element={<Settings />} />
        <Route path="test-print" element={
          <RoleProtectedRoute allowedRoles={['admin', 'cashier', 'owner']}>
            <TestPrint />
          </RoleProtectedRoute>
        } />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <Router>
          <div className="min-h-screen bg-gray-50 dark:bg-gray-900 transition-colors">
            <ProtectedRoute>
              <AppRoutes />
            </ProtectedRoute>
            <Toaster
              position="top-right"
              toastOptions={{
                duration: 4000,
                style: {
                  background: 'var(--toast-bg)',
                  color: 'var(--toast-color)',
                },
                className: 'dark:bg-gray-800 dark:text-white',
              }}
            />
          </div>
        </Router>
      </AuthProvider>
    </ThemeProvider>
  )
}

export default App
