import { useState, useEffect } from 'react'
import { Plus, Edit2, Trash2 } from 'lucide-react'
import { supabase } from '../lib/supabase'
import toast from 'react-hot-toast'
import { useAuth } from '../contexts/AuthContext'

interface MenuItemType {
  id: string
  name: string
  category: 'coffee' | 'non_coffee' | 'food' | 'add_ons'
  price: number
  cost: number
  stock: number
  min_stock: number
  tax_rate: number
  description?: string | null
  image_url?: string | null
  is_available: boolean
}

const categories = [
  { value: 'coffee', label: 'Coffee' },
  { value: 'non_coffee', label: 'Non-Coffee' },
  { value: 'food', label: 'Food' },
  { value: 'add_ons', label: 'Add-ons' },
]

export const Menu = () => {
  const [menuItems, setMenuItems] = useState<MenuItemType[]>([])
  const [loading, setLoading] = useState(true)
  const [isAddingNew, setIsAddingNew] = useState(false)
  const [editingItem, setEditingItem] = useState<MenuItemType | null>(null)
  const { profile } = useAuth()
  const [formData, setFormData] = useState({
    name: '',
    category: 'coffee' as 'coffee' | 'non_coffee' | 'food' | 'add_ons',
    price: 0,
    cost: 0,
    stock: 0,
    min_stock: 5,
    tax_rate: 10, // Store as percentage for form display
    description: '',
    is_available: true,
  })
  const [defaultTaxRate, setDefaultTaxRate] = useState(10)

  useEffect(() => {
    fetchMenuItems()
    fetchDefaultTaxRate()
  }, [])

  const fetchDefaultTaxRate = async () => {
    try {
      const { data, error } = await supabase
        .from('system_settings')
        .select('setting_value')
        .eq('setting_key', 'default_tax_rate')
        .single()

      if (error) throw error
      const rate = parseFloat(data.setting_value) * 100
      setDefaultTaxRate(rate)
      setFormData(prev => ({ ...prev, tax_rate: rate }))
    } catch (error) {
      console.error('Error fetching default tax rate:', error)
      // Keep default 10% if fetch fails
    }
  }

  const fetchMenuItems = async () => {
    try {
      const { data, error } = await supabase
        .from('menu_items')
        .select('*')
        .order('category', { ascending: true })
        .order('name', { ascending: true })

      if (error) throw error
      if ((data || []).length > 0) {
        setMenuItems(data || [])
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
        const query = new URLSearchParams({ select: '*' }).toString()
        const res = await fetch(`${base}/rest/v1/menu_items?${query}`, {
          headers: {
            'Content-Type': 'application/json',
            ...(anon ? { apikey: anon } : {}),
            ...(service ? { Authorization: `Bearer ${service}` } : { Authorization: `Bearer ${anon}` }),
            'Accept-Profile': 'public'
          }
        })
        const json = await res.json()
        if (Array.isArray(json)) {
          const sorted = [...json].sort((a: any, b: any) => {
            const ca = String(a.category || '')
            const cb = String(b.category || '')
            if (ca === cb) return String(a.name || '').localeCompare(String(b.name || ''))
            return ca.localeCompare(cb)
          })
          setMenuItems(sorted as any)
          return
        }
      } catch {}
    } catch (error) {
      console.error('Error fetching menu items:', error)
      toast.error('Failed to load menu items')
    } finally {
      setLoading(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    try {
      if (editingItem) {
        const { error } = await supabase
          .from('menu_items')
          .update({
            ...formData,
            tax_rate: formData.tax_rate / 100, // Convert percentage to decimal
            updated_at: new Date().toISOString(),
          })
          .eq('id', editingItem.id)

        if (error) throw error
        toast.success('Menu item updated successfully')
      } else {
        const { error } = await supabase
          .from('menu_items')
          .insert([{
            ...formData,
            tax_rate: formData.tax_rate / 100 // Convert percentage to decimal
          }])

        if (error) throw error
        toast.success('Menu item created successfully')
      }

      resetForm()
      fetchMenuItems()
    } catch (error: any) {
      console.error('Error saving menu item:', error)
      toast.error(error.message || 'Failed to save menu item')
    }
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Archive this item? It will be hidden from POS but kept for history.')) return

    try {
      const { error } = await supabase
        .from('menu_items')
        .update({ 
          is_available: false,
          updated_at: new Date().toISOString()
        })
        .eq('id', id)

      if (error) throw error
      toast.success('Menu item archived (not available in POS)')
      fetchMenuItems()
    } catch (error: any) {
      console.error('Error archiving menu item:', error)
      toast.error(error.message || 'Failed to archive menu item')
    }
  }

  const handleEdit = (item: MenuItemType) => {
    setEditingItem(item)
    setFormData({
      name: item.name,
      category: item.category,
      price: item.price,
      cost: item.cost,
      stock: item.stock,
      min_stock: item.min_stock,
      tax_rate: item.tax_rate * 100, // Convert decimal to percentage for display
      description: item.description || '',
      is_available: item.is_available,
    })
    setIsAddingNew(true)
  }

  const resetForm = () => {
    setFormData({
      name: '',
      category: 'coffee',
      price: 0,
      cost: 0,
      stock: 0,
      min_stock: 5,
      tax_rate: defaultTaxRate,
      description: '',
      is_available: true,
    })
    setIsAddingNew(false)
    setEditingItem(null)
  }

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0,
    }).format(price)
  }

  const getCategoryLabel = (category: string) => {
    return categories.find(cat => cat.value === category)?.label || category
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-amber-600"></div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
          Menu Management
        </h1>
        <button
          onClick={() => setIsAddingNew(true)}
          className="bg-gradient-to-r from-primary-600 to-vermilion-500 hover:from-primary-700 hover:to-vermilion-600 text-white px-4 py-2 rounded-lg flex items-center space-x-2 transition-all shadow-lg"
        >
          <Plus className="h-4 w-4" />
          <span>Add New Item</span>
        </button>
      </div>

      {/* Add/Edit Form */}
      {isAddingNew && (
        <div className="bg-white dark:bg-gray-700 rounded-lg shadow p-6">
          <h2 className="text-xl font-medium text-gray-900 dark:text-white mb-4">
            {editingItem ? 'Edit Menu Item' : 'Add New Menu Item'}
          </h2>
          
          <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-base font-medium text-gray-700 dark:text-gray-300 mb-1">
                Name
              </label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="w-full rounded-lg border-gray-300 dark:border-gray-600 dark:bg-gray-600 dark:text-white focus:border-amber-500 focus:ring-amber-500"
                required
              />
            </div>

            <div>
              <label className="block text-base font-medium text-gray-700 dark:text-gray-300 mb-1">
                Category
              </label>
              <select
                value={formData.category}
                onChange={(e) => setFormData({ ...formData, category: e.target.value as any })}
                className="w-full rounded-lg border-gray-300 dark:border-gray-600 dark:bg-gray-600 dark:text-white focus:border-amber-500 focus:ring-amber-500"
              >
                {categories.map((cat) => (
                  <option key={cat.value} value={cat.value}>
                    {cat.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-base font-medium text-gray-700 dark:text-gray-300 mb-1">
                Price (IDR)
              </label>
              <input
                type="number"
                value={formData.price}
                onChange={(e) => setFormData({ ...formData, price: Number(e.target.value) })}
                className="w-full rounded-lg border-gray-300 dark:border-gray-600 dark:bg-gray-600 dark:text-white focus:border-amber-500 focus:ring-amber-500"
                required
                min="0"
              />
            </div>

            <div>
              <label className="block text-base font-medium text-gray-700 dark:text-gray-300 mb-1">
                Cost (IDR)
              </label>
              <input
                type="number"
                value={formData.cost}
                onChange={(e) => setFormData({ ...formData, cost: Number(e.target.value) })}
                className="w-full rounded-lg border-gray-300 dark:border-gray-600 dark:bg-gray-600 dark:text-white focus:border-amber-500 focus:ring-amber-500"
                min="0"
              />
            </div>

            <div>
              <label className="block text-base font-medium text-gray-700 dark:text-gray-300 mb-1">
                Stock
              </label>
              <input
                type="number"
                value={formData.stock}
                onChange={(e) => setFormData({ ...formData, stock: Number(e.target.value) })}
                className="w-full rounded-lg border-gray-300 dark:border-gray-600 dark:bg-gray-600 dark:text-white focus:border-amber-500 focus:ring-amber-500"
                required
                min="0"
              />
            </div>

            <div>
              <label className="block text-base font-medium text-gray-700 dark:text-gray-300 mb-1">
                Minimum Stock
              </label>
              <input
                type="number"
                value={formData.min_stock}
                onChange={(e) => setFormData({ ...formData, min_stock: Number(e.target.value) })}
                className="w-full rounded-lg border-gray-300 dark:border-gray-600 dark:bg-gray-600 dark:text-white focus:border-amber-500 focus:ring-amber-500"
                min="0"
              />
            </div>

            <div>
              <label className="block text-base font-medium text-gray-700 dark:text-gray-300 mb-1">
                Tax Rate (%)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                max="100"
                value={formData.tax_rate}
                onChange={(e) => setFormData({ ...formData, tax_rate: Number(e.target.value) })}
                className="w-full rounded-lg border-gray-300 dark:border-gray-600 dark:bg-gray-600 dark:text-white focus:border-amber-500 focus:ring-amber-500"
              />
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                Enter percentage (e.g., 10 for 10%). Default: {defaultTaxRate}%
              </p>
            </div>

            <div className="md:col-span-2">
              <label className="block text-base font-medium text-gray-700 dark:text-gray-300 mb-1">
                Description
              </label>
              <textarea
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                className="w-full rounded-lg border-gray-300 dark:border-gray-600 dark:bg-gray-600 dark:text-white focus:border-amber-500 focus:ring-amber-500"
                rows={3}
              />
            </div>


            <div className="flex items-center">
              <input
                type="checkbox"
                id="is_available"
                checked={formData.is_available}
                onChange={(e) => setFormData({ ...formData, is_available: e.target.checked })}
                className="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
              />
              <label htmlFor="is_available" className="ml-2 text-base text-gray-700 dark:text-gray-300">
                Available
              </label>
            </div>

            <div className="md:col-span-2 flex space-x-3">
              <button
                type="submit"
                className="bg-gradient-to-r from-primary-600 to-vermilion-500 hover:from-primary-700 hover:to-vermilion-600 text-white px-4 py-2 rounded-lg transition-all shadow-lg"
              >
                {editingItem ? 'Update Item' : 'Create Item'}
              </button>
              <button
                type="button"
                onClick={resetForm}
                className="bg-gray-300 hover:bg-gray-400 dark:bg-gray-600 dark:hover:bg-gray-500 text-gray-700 dark:text-gray-300 px-4 py-2 rounded-lg transition-colors"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Menu Items Table */}
      <div className="bg-white dark:bg-gray-700 rounded-lg shadow overflow-hidden">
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
                  Price
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                  Stock
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                  Status
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="bg-white dark:bg-gray-700 divide-y divide-gray-200 dark:divide-gray-600">
              {menuItems.map((item) => (
                <tr key={item.id}>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm font-medium text-gray-900 dark:text-white">
                      {item.name}
                    </div>
                    {item.description && (
                      <div className="text-sm text-gray-500 dark:text-gray-400 truncate max-w-xs">
                        {item.description}
                      </div>
                    )}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 dark:text-white">
                    {getCategoryLabel(item.category)}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 dark:text-white">
                    <div>{formatPrice(item.price)}</div>
                    <div className="text-xs text-gray-500 dark:text-gray-400">
                      Cost: {formatPrice(item.cost)} | Tax: {(item.tax_rate * 100).toFixed(1)}%
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm text-gray-900 dark:text-white">{item.stock}</div>
                    <div className="text-xs text-gray-500 dark:text-gray-400">
                      Min: {item.min_stock}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex flex-col space-y-1">
                      <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                        item.is_available
                          ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200'
                          : 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200'
                      }`}>
                        {item.is_available ? 'Available' : 'Not Available'}
                      </span>
                      {item.stock <= item.min_stock && (
                        <span className="inline-flex px-2 py-1 text-xs font-semibold rounded-full bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200">
                          Low Stock
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                    <div className="flex space-x-2">
                      <button
                        onClick={() => handleEdit(item)}
                        className="text-primary-600 hover:text-primary-700 dark:text-cream-400 dark:hover:text-cream-300"
                      >
                        <Edit2 className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => handleDelete(item.id)}
                        className="text-red-600 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {menuItems.length === 0 && (
        <div className="text-center text-gray-500 dark:text-gray-400 py-12">
          No menu items found. Add your first item to get started.
        </div>
      )}
    </div>
  )
}
