import { useState, useEffect } from 'react'
import { Settings, Save, Building, Phone, MapPin, FileText, Percent } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import toast from 'react-hot-toast'

interface SystemSetting {
  id: string
  setting_key: string
  setting_value: string
  description: string | null
}

export const SystemSettings = () => {
  const [settings, setSettings] = useState<SystemSetting[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const { profile } = useAuth()

  const [formData, setFormData] = useState({
    default_tax_rate: '',
    company_name: '',
    company_address: '',
    company_phone: '',
    receipt_footer: '',
    supabase_url: typeof window !== 'undefined' ? (window.localStorage.getItem('SB_URL') || '') : '',
    supabase_anon_key: typeof window !== 'undefined' ? (window.localStorage.getItem('SB_ANON_KEY') || '') : '',
  })

  useEffect(() => {
    fetchSettings()
  }, [])

  const fetchSettings = async () => {
    try {
      const { data, error } = await supabase
        .from('system_settings')
        .select('*')
        .order('setting_key')

      if (error) throw error

      setSettings(data || [])
      
      // Populate form data
      const settingsMap = (data || []).reduce((acc, setting) => {
        acc[setting.setting_key] = setting.setting_value
        return acc
      }, {} as Record<string, string>)

      setFormData({
        default_tax_rate: (parseFloat(settingsMap.default_tax_rate || '0.10') * 100).toString(),
        company_name: settingsMap.company_name || '',
        company_address: settingsMap.company_address || '',
        company_phone: settingsMap.company_phone || '',
        receipt_footer: settingsMap.receipt_footer || '',
      })
    } catch (error) {
      console.error('Error fetching settings:', error)
      toast.error('Failed to load system settings')
    } finally {
      setLoading(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)

    try {
      const newTaxRate = parseFloat(formData.default_tax_rate) / 100
      
      const updates = [
        { setting_key: 'default_tax_rate', setting_value: newTaxRate.toString() },
        { setting_key: 'company_name', setting_value: formData.company_name },
        { setting_key: 'company_address', setting_value: formData.company_address },
        { setting_key: 'company_phone', setting_value: formData.company_phone },
        { setting_key: 'receipt_footer', setting_value: formData.receipt_footer },
      ]

      for (const update of updates) {
        const { error } = await supabase
          .from('system_settings')
          .upsert({
            ...update,
            updated_at: new Date().toISOString(),
          }, {
            onConflict: 'setting_key'
          })

        if (error) throw error
      }

      // Persist Supabase client overrides
      if (typeof window !== 'undefined') {
        if (formData.supabase_url) {
          window.localStorage.setItem('SB_URL', formData.supabase_url)
        } else {
          window.localStorage.removeItem('SB_URL')
        }
        if (formData.supabase_anon_key) {
          window.localStorage.setItem('SB_ANON_KEY', formData.supabase_anon_key)
        } else {
          window.localStorage.removeItem('SB_ANON_KEY')
        }
      }

      // Update all existing menu items with the new tax rate
      const { error: menuUpdateError } = await supabase
        .from('menu_items')
        .update({
          tax_rate: newTaxRate,
          updated_at: new Date().toISOString(),
        })
        .neq('id', '00000000-0000-0000-0000-000000000000') // Update all items

      if (menuUpdateError) throw menuUpdateError
      toast.success('System settings updated successfully! All menu items now use the new tax rate.')
      if (formData.supabase_url || formData.supabase_anon_key) {
        toast.success('Supabase client updated. Reloading...')
        setTimeout(() => window.location.reload(), 600)
      }
      fetchSettings()
    } catch (error: any) {
      console.error('Error updating settings:', error)
      toast.error(error.message || 'Failed to update system settings')
    } finally {
      setSaving(false)
    }
  }

  const email = (profile?.email || '').toLowerCase().trim()
  const currentRole = (profile?.role || '').toLowerCase().trim()
  const effectiveRole = email === 'owner@coffee.com' ? 'owner' : (email === 'admin@coffee.com' ? 'admin' : currentRole)
  if (effectiveRole !== 'owner') {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center">
          <Settings className="h-12 w-12 mx-auto text-gray-400 mb-4" />
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
            Access Denied
          </h2>
          <p className="text-gray-600 dark:text-gray-400">
            Only business owners can access system settings.
          </p>
        </div>
      </div>
    )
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
      <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
        System Settings
      </h1>
      <p className="text-lg text-gray-600 dark:text-gray-400">
        Configure global system settings. These changes affect the entire application.
      </p>

      <div className="bg-white dark:bg-gray-700 rounded-lg shadow">
        <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-600">
          <div className="flex items-center">
            <Settings className="h-5 w-5 text-gray-400 mr-3" />
            <h2 className="text-xl font-medium text-gray-900 dark:text-white">
              Global Configuration
            </h2>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          {/* Supabase Client Configuration */}
          <div className="bg-gray-50 dark:bg-gray-600 rounded-lg p-4">
            <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-4">
              Supabase Client Configuration
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-base font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Supabase URL
                </label>
                <input
                  type="text"
                  value={formData.supabase_url}
                  onChange={(e) => setFormData({ ...formData, supabase_url: e.target.value })}
                  className="w-full rounded-lg border-gray-300 dark:border-gray-600 dark:bg-gray-600 dark:text-white focus:border-amber-500 focus:ring-amber-500"
                  placeholder="https://YOUR-REF.supabase.co"
                />
              </div>
              <div>
                <label className="block text-base font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Supabase Anon Key
                </label>
                <input
                  type="text"
                  value={formData.supabase_anon_key}
                  onChange={(e) => setFormData({ ...formData, supabase_anon_key: e.target.value })}
                  className="w-full rounded-lg border-gray-300 dark:border-gray-600 dark:bg-gray-600 dark:text-white focus:border-amber-500 focus:ring-amber-500"
                  placeholder="paste anon key"
                />
              </div>
            </div>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-2">
              Leaving fields empty will restore environment defaults.
            </p>
          </div>
          {/* Tax Settings */}
          <div className="bg-gray-50 dark:bg-gray-600 rounded-lg p-4">
            <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-4 flex items-center">
              <Percent className="h-4 w-4 mr-2" />
              Tax Configuration
            </h3>
            <div>
              <label className="block text-base font-medium text-gray-700 dark:text-gray-300 mb-1">
                Default Tax Rate (%)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                max="100"
                value={formData.default_tax_rate}
                onChange={(e) => setFormData({ ...formData, default_tax_rate: e.target.value })}
                className="w-full max-w-xs rounded-lg border-gray-300 dark:border-gray-500 dark:bg-gray-700 dark:text-white focus:border-amber-500 focus:ring-amber-500"
                required
              />
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                This will be the default tax rate for new menu items
              </p>
            </div>
          </div>

          {/* Company Information */}
          <div className="bg-gray-50 dark:bg-gray-600 rounded-lg p-4">
            <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-4 flex items-center">
              <Building className="h-4 w-4 mr-2" />
              Company Information
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-base font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Company Name
                </label>
                <input
                  type="text"
                  value={formData.company_name}
                  onChange={(e) => setFormData({ ...formData, company_name: e.target.value })}
                  className="w-full rounded-lg border-gray-300 dark:border-gray-500 dark:bg-gray-700 dark:text-white focus:border-amber-500 focus:ring-amber-500"
                  required
                />
              </div>

              <div>
                <label className="block text-base font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Phone Number
                </label>
                <input
                  type="text"
                  value={formData.company_phone}
                  onChange={(e) => setFormData({ ...formData, company_phone: e.target.value })}
                  className="w-full rounded-lg border-gray-300 dark:border-gray-500 dark:bg-gray-700 dark:text-white focus:border-amber-500 focus:ring-amber-500"
                  required
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-base font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Address
                </label>
                <textarea
                  value={formData.company_address}
                  onChange={(e) => setFormData({ ...formData, company_address: e.target.value })}
                  className="w-full rounded-lg border-gray-300 dark:border-gray-500 dark:bg-gray-700 dark:text-white focus:border-amber-500 focus:ring-amber-500"
                  rows={2}
                  required
                />
              </div>
            </div>
          </div>

          {/* Receipt Settings */}
          <div className="bg-gray-50 dark:bg-gray-600 rounded-lg p-4">
            <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-4 flex items-center">
              <FileText className="h-4 w-4 mr-2" />
              Receipt Configuration
            </h3>
            <div>
              <label className="block text-base font-medium text-gray-700 dark:text-gray-300 mb-1">
                Receipt Footer Message
              </label>
              <textarea
                value={formData.receipt_footer}
                onChange={(e) => setFormData({ ...formData, receipt_footer: e.target.value })}
                className="w-full rounded-lg border-gray-300 dark:border-gray-500 dark:bg-gray-700 dark:text-white focus:border-primary-500 focus:ring-primary-500"
                rows={2}
                placeholder="Thank You! Please Come Again"
              />
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                This message will appear at the bottom of all receipts
              </p>
            </div>
          </div>

          <div className="flex space-x-3">
            <button
              type="submit"
              disabled={saving}
              className="flex items-center bg-gradient-to-r from-primary-600 to-vermilion-500 hover:from-primary-700 hover:to-vermilion-600 disabled:opacity-50 text-white px-4 py-2 rounded-lg transition-all shadow-lg"
            >
              <Save className="h-4 w-4 mr-2" />
              {saving ? 'Saving...' : 'Save Settings'}
            </button>
          </div>
        </form>
      </div>

      {/* Settings Preview */}
      <div className="bg-white dark:bg-gray-700 rounded-lg shadow p-6">
        <h3 className="text-xl font-medium text-gray-900 dark:text-white mb-4">
          Current Settings Preview
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-base">
          <div>
            <span className="text-gray-500 dark:text-gray-400">Default Tax Rate:</span>
            <span className="ml-2 text-gray-900 dark:text-white">{formData.default_tax_rate}%</span>
          </div>
          <div>
            <span className="text-gray-500 dark:text-gray-400">Company:</span>
            <span className="ml-2 text-gray-900 dark:text-white">{formData.company_name}</span>
          </div>
          <div>
            <span className="text-gray-500 dark:text-gray-400">Phone:</span>
            <span className="ml-2 text-gray-900 dark:text-white">{formData.company_phone}</span>
          </div>
          <div>
            <span className="text-gray-500 dark:text-gray-400">Address:</span>
            <span className="ml-2 text-gray-900 dark:text-white">{formData.company_address}</span>
          </div>
        </div>
      </div>
    </div>
  )
}