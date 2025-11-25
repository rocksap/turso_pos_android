import { Fragment } from 'react'
import { NavLink } from 'react-router-dom'
import { 
  ShoppingCart, 
  Package, 
  BarChart3, 
  Users, 
  Settings,
  Printer,
  Coffee,
  LogOut,
  Moon,
  Sun,
  TrendingUp,
  X
} from 'lucide-react'
import { useAuth } from '../../contexts/AuthContext'
import { useTheme } from '../../contexts/ThemeContext'

const navigation = [
  { name: 'POS', href: '/', icon: ShoppingCart, roles: ['admin', 'cashier', 'owner'] },
  { name: 'Menu', href: '/menu', icon: Coffee, roles: ['admin', 'owner'] },
  { name: 'Inventory', href: '/inventory', icon: Package, roles: ['admin', 'cashier', 'owner'] },
  { name: 'History', href: '/history', icon: BarChart3, roles: ['cashier'] },
  { name: 'Reports', href: '/reports', icon: BarChart3, roles: ['admin', 'owner'] },
  { name: 'Profit Analysis', href: '/profit-analysis', icon: TrendingUp, roles: ['owner'] },
  { name: 'Users', href: '/users', icon: Users, roles: ['owner'] },
  { name: 'System Settings', href: '/system-settings', icon: Settings, roles: ['owner'] },
  { name: 'Settings', href: '/settings', icon: Settings, roles: ['admin', 'cashier', 'owner'] },
  { name: 'Test Print', href: '/test-print', icon: Printer, roles: ['admin', 'cashier', 'owner'] },
]

interface SidebarProps {
  onClose?: () => void
}

export const Sidebar = ({ onClose }: SidebarProps) => {
  const { user, profile, signOut } = useAuth()
  const { isDarkMode, toggleDarkMode } = useTheme()

  const userEmail = (profile?.email || user?.email || '').toLowerCase().trim()
  const baseRole = (profile?.role || '').toLowerCase().trim()
  const fallbackRole = userEmail === 'owner@coffee.com' ? 'owner' : (userEmail === 'admin@coffee.com' ? 'admin' : (baseRole || 'cashier'))
  const effectiveRole = fallbackRole

  const filteredNavigation = navigation.filter(item => 
    effectiveRole && item.roles.includes(effectiveRole)
  )

  const handleNavClick = () => {
    if (onClose) {
      onClose()
    }
  }

  return (
    <div className="flex h-full w-full flex-col bg-white dark:bg-gray-800 shadow-lg">
      {/* Logo */}
      <div className="flex items-center justify-between min-h-[64px] px-4 bg-gradient-to-r from-primary-600 to-vermilion-500 dark:from-primary-700 dark:to-vermilion-600 safe-area-inset">
        <div className="flex items-center">
          <Coffee className="h-6 w-6 sm:h-8 sm:w-8 text-white" />
          <span className="ml-2 text-base sm:text-lg lg:text-xl font-bold text-white">
            Kickstart Brew
          </span>
        </div>
        {/* Close button for mobile */}
        {onClose && (
          <button
            onClick={onClose}
            className="lg:hidden p-2 rounded-md text-white hover:bg-white/20 touch-manipulation min-w-[44px] min-h-[44px] flex items-center justify-center"
          >
            <X className="h-6 w-6" />
          </button>
        )}
      </div>

      {/* User Info */}
      <div className="p-4 border-b border-gray-200 dark:border-gray-700">
        <div className="text-sm sm:text-base font-medium text-gray-900 dark:text-gray-100 truncate">
          {profile?.name}
        </div>
        <div className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 capitalize">
          {effectiveRole}
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 p-4 space-y-2 overflow-y-auto">
        {filteredNavigation.map((item) => (
          <NavLink
            key={item.name}
            to={item.href}
            onClick={handleNavClick}
            className={({ isActive }) =>
              `flex items-center px-3 py-2 sm:py-3 rounded-lg text-sm sm:text-base font-medium transition-colors ${
                isActive
                  ? 'bg-gradient-to-r from-primary-100 to-cream-100 text-primary-700 dark:bg-gradient-to-r dark:from-primary-900 dark:to-denim-900 dark:text-primary-200'
                  : 'text-gray-700 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-700'
              } touch-manipulation min-h-[48px]`
            }
          >
            <item.icon className="h-5 w-5 sm:h-6 sm:w-6 mr-3 flex-shrink-0" />
            <span className="truncate">{item.name}</span>
          </NavLink>
        ))}
      </nav>

      {/* Footer */}
      <div className="p-4 border-t border-gray-200 dark:border-gray-700 space-y-2 safe-area-inset">
        <button
          onClick={toggleDarkMode}
          className="flex items-center w-full px-3 py-3 text-sm sm:text-base font-medium text-gray-700 rounded-lg hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-700 transition-colors touch-manipulation min-h-[48px]"
        >
          {isDarkMode ? (
            <Sun className="h-5 w-5 sm:h-6 sm:w-6 mr-3 flex-shrink-0" />
          ) : (
            <Moon className="h-5 w-5 sm:h-6 sm:w-6 mr-3 flex-shrink-0" />
          )}
          <span className="truncate">{isDarkMode ? 'Light Mode' : 'Dark Mode'}</span>
        </button>
        
        <button
          onClick={signOut}
          className="flex items-center w-full px-3 py-3 text-sm sm:text-base font-medium text-red-600 rounded-lg hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-900/20 transition-colors touch-manipulation min-h-[48px]"
        >
          <LogOut className="h-5 w-5 sm:h-6 sm:w-6 mr-3 flex-shrink-0" />
          <span className="truncate">Sign Out</span>
        </button>
      </div>
    </div>
  )
}
