import { useState, useEffect } from 'react'
import { AlertTriangle, Package, TrendingDown, TrendingUp, Minus, Plus } from 'lucide-react'
import { supabase } from '../lib/supabase'
import toast from 'react-hot-toast'

interface InventoryItem {
  id: string
  name: string
  category: string
  stock: number
  min_stock: number
  cost: number
  price: number
  is_available: boolean
}

export const Inventory = () => {
  const [inventoryItems, setInventoryItems] = useState<InventoryItem[]>([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('all')

  useEffect(() => {
    fetchInventoryItems()
  }, [])

  const fetchInventoryItems = async () => {
    try {
      const { data, error } = await supabase
        .from('menu_items')
        .select('id, name, category, stock, min_stock, cost, price, is_available')
        .order('name')

      if (error) throw error
      if ((data || []).length > 0) {
        setInventoryItems(data || [])
        return
      }
      try {
        let base = (import.meta.env.VITE_SUPABASE_URL as string) || ''
        const anon = (import.meta.env.VITE_SUPABASE_ANON_KEY as string) || ''
        const service = (import.meta.env.VITE_SUPABASE_SERVICE_ROLE_KEY as string) || ''
        if ((!base || base === 'undefined') && anon) {
          try {
            const parts = (anon || '').split('.')
            const b = (parts[1] || '').replace(/-/g, '+').replace(/_/g, '/')
            const pad = b.length % 4
            const b64 = pad ? b + '='.repeat(4 - pad) : b
            const payload = JSON.parse(typeof atob === 'function' ? atob(b64) : Buffer.from(b64, 'base64').toString('utf-8'))
            const ref = String((payload as any)?.ref || '')
            if (ref) base = `https://${ref}.supabase.co`
          } catch {}
        }
        const params = new URLSearchParams({ select: 'id,name,category,stock,min_stock,cost,price,is_available' }).toString()
        const res = await fetch(`${base}/rest/v1/menu_items?${params}`, {
          headers: {
            'Content-Type': 'application/json',
            ...(anon ? { apikey: anon } : {}),
            ...(service ? { Authorization: `Bearer ${service}` } : { Authorization: `Bearer ${anon}` }),
            'Accept-Profile': 'public'
          }
        })
        const json = await res.json()
        if (Array.isArray(json)) {
          const sorted = [...json].sort((a: any, b: any) => String(a.name || '').localeCompare(String(b.name || '')))
          setInventoryItems(sorted as any)
          return
        }
      } catch {}
    } catch (error) {
      console.error('Error fetching inventory:', error)
      toast.error('Failed to load inventory')
    } finally {
      setLoading(false)
    }
  }

  const updateStock = async (id: string, newStock: number) => {
    if (newStock < 0) return

    try {
      const { error } = await supabase
        .from('menu_items')
        .update({ 
          stock: newStock,
          updated_at: new Date().toISOString()
        })
        .eq('id', id)

      if (error) throw error
      
      setInventoryItems(items =>
        items.map(item =>
          item.id === id ? { ...item, stock: newStock } : item
        )
      )
      toast.success('Stock updated successfully')
    } catch (error: any) {
      console.error('Error updating stock:', error)
      toast.error(error.message || 'Failed to update stock')
    }
  }

  const filteredItems = inventoryItems.filter(item => {
    switch (filter) {
      case 'low':
        return item.stock <= item.min_stock
      case 'out':
        return item.stock === 0
      case 'available':
        return item.stock > 0
      default:
        return true
    }
  })

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0,
    }).format(price)
  }

  const getCategoryLabel = (category: string) => {
    const categories = {
      coffee: 'Coffee',
      non_coffee: 'Non-Coffee',
      food: 'Food',
      add_ons: 'Add-ons'
    }
    return categories[category as keyof typeof categories] || category
  }

  const totalItems = inventoryItems.length
  const lowStockItems = inventoryItems.filter(item => item.stock <= item.min_stock).length
  const outOfStockItems = inventoryItems.filter(item => item.stock === 0).length
  const totalValue = inventoryItems.reduce((sum, item) => sum + (item.stock * item.cost), 0)

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-amber-600"></div>
      </div>
    )
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white mb-4 sm:mb-0">
          Inventory Management
        </h1>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6">
        <div className="bg-white dark:bg-gray-700 rounded-lg shadow p-4 sm:p-6">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <Package className="h-6 w-6 sm:h-8 sm:w-8 text-blue-600" />
            </div>
            <div className="ml-3 sm:ml-5 w-0 flex-1">
              <dl>
                <dt className="text-xs sm:text-sm font-medium text-gray-500 dark:text-gray-400 truncate">
                  Total Items
                </dt>
                <dd className="text-lg sm:text-xl font-semibold text-gray-900 dark:text-white">
                  {totalItems}
                </dd>
              </dl>
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-gray-700 rounded-lg shadow p-4 sm:p-6">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <AlertTriangle className="h-6 w-6 sm:h-8 sm:w-8 text-yellow-600" />
            </div>
            <div className="ml-3 sm:ml-5 w-0 flex-1">
              <dl>
                <dt className="text-xs sm:text-sm font-medium text-gray-500 dark:text-gray-400 truncate">
                  Low Stock
                </dt>
                <dd className="text-lg sm:text-xl font-semibold text-gray-900 dark:text-white">
                  {lowStockItems}
                </dd>
              </dl>
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-gray-700 rounded-lg shadow p-4 sm:p-6">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <TrendingDown className="h-6 w-6 sm:h-8 sm:w-8 text-red-600" />
            </div>
            <div className="ml-3 sm:ml-5 w-0 flex-1">
              <dl>
                <dt className="text-xs sm:text-sm font-medium text-gray-500 dark:text-gray-400 truncate">
                  Out of Stock
                </dt>
                <dd className="text-lg sm:text-xl font-semibold text-gray-900 dark:text-white">
                  {outOfStockItems}
                </dd>
              </dl>
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-gray-700 rounded-lg shadow p-4 sm:p-6">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <TrendingUp className="h-6 w-6 sm:h-8 sm:w-8 text-green-600" />
            </div>
            <div className="ml-3 sm:ml-5 w-0 flex-1">
              <dl>
                <dt className="text-xs sm:text-sm font-medium text-gray-500 dark:text-gray-400 truncate">
                  Total Value
                </dt>
                <dd className="text-lg sm:text-xl font-semibold text-gray-900 dark:text-white">
                  {formatPrice(totalValue)}
                </dd>
              </dl>
            </div>
          </div>
        </div>
      </div>

      {/* Filter Buttons */}
      <div className="flex flex-wrap gap-2 sm:gap-4">
        {[
          { key: 'all', label: 'All Items' },
          { key: 'low', label: 'Low Stock' },
          { key: 'out', label: 'Out of Stock' },
          { key: 'available', label: 'Available' }
        ].map((filterOption) => (
          <button
            key={filterOption.key}
            onClick={() => setFilter(filterOption.key)}
            className={`px-3 py-2 sm:px-4 sm:py-2 rounded-lg font-medium text-sm sm:text-base transition-colors ${
              filter === filterOption.key
                ? 'bg-gradient-to-r from-primary-600 to-vermilion-500 text-white'
                : 'bg-white dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-600'
            }`}
          >
            {filterOption.label}
          </button>
        ))}
      </div>

      {/* Desktop Table View */}
      <div className="hidden lg:block bg-white dark:bg-gray-700 rounded-lg shadow overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-600">
            <thead className="bg-gray-50 dark:bg-gray-600">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                  Item
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                  Category
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                  Current Stock
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                  Min Stock
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                  Value
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="bg-white dark:bg-gray-700 divide-y divide-gray-200 dark:divide-gray-600">
              {filteredItems.map((item) => (
                <tr key={item.id} className={item.stock <= item.min_stock ? 'bg-yellow-50 dark:bg-yellow-900/20' : ''}>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center">
                      <div>
                        <div className="text-sm font-medium text-gray-900 dark:text-white">
                          {item.name}
                        </div>
                        {item.stock <= item.min_stock && (
                          <div className="flex items-center text-yellow-600 dark:text-yellow-400">
                            <AlertTriangle className="h-3 w-3 mr-1" />
                            <span className="text-xs">Low stock warning</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 dark:text-white">
                    {getCategoryLabel(item.category)}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center space-x-2">
                      <button
                        onClick={() => updateStock(item.id, item.stock - 1)}
                        disabled={item.stock <= 0}
                        className="bg-red-100 hover:bg-red-200 dark:bg-red-900 dark:hover:bg-red-800 text-red-600 dark:text-red-400 rounded p-1 disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        <Minus className="h-4 w-4" />
                      </button>
                      <span className="text-sm font-medium text-gray-900 dark:text-white w-12 text-center">
                        {item.stock}
                      </span>
                      <button
                        onClick={() => updateStock(item.id, item.stock + 1)}
                        className="bg-green-100 hover:bg-green-200 dark:bg-green-900 dark:hover:bg-green-800 text-green-600 dark:text-green-400 rounded p-1"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 dark:text-white">
                    {item.min_stock}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 dark:text-white">
                    <div>{formatPrice(item.stock * item.cost)}</div>
                    <div className="text-xs text-gray-500 dark:text-gray-400">
                      {formatPrice(item.cost)} each
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <input
                      type="number"
                      value={item.stock}
                      onChange={(e) => {
                        const newStock = parseInt(e.target.value) || 0
                        updateStock(item.id, newStock)
                      }}
                      className="w-20 rounded border-gray-300 dark:border-gray-600 dark:bg-gray-600 dark:text-white focus:border-primary-500 focus:ring-primary-500 text-sm"
                      min="0"
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Mobile Card View */}
      <div className="lg:hidden space-y-3">
        {filteredItems.map((item) => (
          <div 
            key={item.id} 
            className={`bg-white dark:bg-gray-700 rounded-lg shadow p-4 ${
              item.stock <= item.min_stock ? 'border-l-4 border-yellow-500' : ''
            }`}
          >
            <div className="flex items-start justify-between mb-3">
              <div className="flex-1">
                <h3 className="text-base font-semibold text-gray-900 dark:text-white">
                  {item.name}
                </h3>
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  {getCategoryLabel(item.category)}
                </p>
                {item.stock <= item.min_stock && (
                  <div className="flex items-center text-yellow-600 dark:text-yellow-400 mt-1">
                    <AlertTriangle className="h-4 w-4 mr-1" />
                    <span className="text-xs">Low stock warning</span>
                  </div>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 mb-4">
              <div>
                <p className="text-xs text-gray-500 dark:text-gray-400">Current Stock</p>
                <p className="text-lg font-semibold text-gray-900 dark:text-white">
                  {item.stock}
                </p>
              </div>
              <div>
                <p className="text-xs text-gray-500 dark:text-gray-400">Min Stock</p>
                <p className="text-lg font-semibold text-gray-900 dark:text-white">
                  {item.min_stock}
                </p>
              </div>
              <div>
                <p className="text-xs text-gray-500 dark:text-gray-400">Total Value</p>
                <p className="text-sm font-medium text-gray-900 dark:text-white">
                  {formatPrice(item.stock * item.cost)}
                </p>
              </div>
              <div>
                <p className="text-xs text-gray-500 dark:text-gray-400">Cost Each</p>
                <p className="text-sm font-medium text-gray-900 dark:text-white">
                  {formatPrice(item.cost)}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <button
                  onClick={() => updateStock(item.id, item.stock - 1)}
                  disabled={item.stock <= 0}
                  className="bg-red-100 hover:bg-red-200 dark:bg-red-900 dark:hover:bg-red-800 text-red-600 dark:text-red-400 rounded-lg p-2 disabled:opacity-50 disabled:cursor-not-allowed touch-manipulation"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="text-lg font-semibold text-gray-900 dark:text-white min-w-[3rem] text-center">
                  {item.stock}
                </span>
                <button
                  onClick={() => updateStock(item.id, item.stock + 1)}
                  className="bg-green-100 hover:bg-green-200 dark:bg-green-900 dark:hover:bg-green-800 text-green-600 dark:text-green-400 rounded-lg p-2 touch-manipulation"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
              
              <div className="flex items-center space-x-2">
                <label className="text-xs text-gray-500 dark:text-gray-400">Set:</label>
                <input
                  type="number"
                  value={item.stock}
                  onChange={(e) => {
                    const newStock = parseInt(e.target.value) || 0
                    updateStock(item.id, newStock)
                  }}
                  className="w-16 rounded border-gray-300 dark:border-gray-600 dark:bg-gray-600 dark:text-white focus:border-primary-500 focus:ring-primary-500 text-sm"
                  min="0"
                />
              </div>
            </div>
          </div>
        ))}
      </div>

      {filteredItems.length === 0 && (
        <div className="text-center text-gray-500 dark:text-gray-400 py-12">
          No items found matching the selected filter.
        </div>
      )}
    </div>
  )
}
