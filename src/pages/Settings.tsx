import { useState, useEffect } from 'react'
import { User, Save } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { supabase } from '../lib/supabase'
import toast from 'react-hot-toast'

export const Settings = () => {
  const { profile, user } = useAuth()
  const [formData, setFormData] = useState({
    name: '',
    email: '',
  })
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (profile) {
      setFormData({
        name: profile.name,
        email: profile.email,
      })
    }
  }, [profile])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user || !profile) return

    setLoading(true)
    try {
      // Update profile
      const { error: profileError } = await supabase
        .from('profiles')
        .update({
          name: formData.name,
          updated_at: new Date().toISOString(),
        })
        .eq('id', user.id)

      if (profileError) throw profileError

      // Update email in auth if changed
      if (formData.email !== profile.email) {
        const { error: emailError } = await supabase.auth.updateUser({
          email: formData.email,
        })
        if (emailError) throw emailError
        toast.success('Email update confirmation sent to your new email address')
      }

      toast.success('Profile updated successfully')
    } catch (error: any) {
      console.error('Error updating profile:', error)
      toast.error(error.message || 'Failed to update profile')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
        Settings
      </h1>

      <div className="bg-white dark:bg-gray-700 rounded-lg shadow">
        <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-600">
          <div className="flex items-center">
            <User className="h-5 w-5 text-gray-400 mr-3" />
            <h2 className="text-xl font-medium text-gray-900 dark:text-white">
              Profile Settings
            </h2>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-base font-medium text-gray-700 dark:text-gray-300 mb-1">
              Full Name
            </label>
            <input
              type="text"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className="w-full max-w-md rounded-lg border-gray-300 dark:border-gray-600 dark:bg-gray-600 dark:text-white focus:border-amber-500 focus:ring-amber-500"
              required
            />
          </div>

          <div>
            <label className="block text-base font-medium text-gray-700 dark:text-gray-300 mb-1">
              Email Address
            </label>
            <input
              type="email"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              className="w-full max-w-md rounded-lg border-gray-300 dark:border-gray-600 dark:bg-gray-600 dark:text-white focus:border-primary-500 focus:ring-primary-500"
              required
            />
          </div>

          <div>
            <label className="block text-base font-medium text-gray-700 dark:text-gray-300 mb-1">
              Role
            </label>
            <input
              type="text"
              value={profile?.role || ''}
              disabled
              className="w-full max-w-md rounded-lg border-gray-300 dark:border-gray-600 dark:bg-gray-600 dark:text-gray-400 bg-gray-50 dark:bg-gray-800 capitalize"
            />
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
              Contact your administrator to change your role
            </p>
          </div>

          <div className="flex space-x-3">
            <button
              type="submit"
              disabled={loading}
              className="flex items-center bg-gradient-to-r from-primary-600 to-vermilion-500 hover:from-primary-700 hover:to-vermilion-600 disabled:opacity-50 text-white px-4 py-2 rounded-lg transition-all shadow-lg"
            >
              <Save className="h-4 w-4 mr-2" />
              {loading ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>

      {/* System Info */}
      <div className="bg-white dark:bg-gray-700 rounded-lg shadow p-6">
        <h3 className="text-xl font-medium text-gray-900 dark:text-white mb-4">
          System Information
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-base">
          <div>
            <span className="text-gray-500 dark:text-gray-400">Version:</span>
            <span className="ml-2 text-gray-900 dark:text-white">1.0.0</span>
          </div>
          <div>
            <span className="text-gray-500 dark:text-gray-400">Last Updated:</span>
            <span className="ml-2 text-gray-900 dark:text-white">January 2025</span>
          </div>
          <div>
            <span className="text-gray-500 dark:text-gray-400">Database:</span>
            <span className="ml-2 text-gray-900 dark:text-white">Supabase</span>
          </div>
          <div>
            <span className="text-gray-500 dark:text-gray-400">Environment:</span>
            <span className="ml-2 text-gray-900 dark:text-white">Production</span>
          </div>
        </div>
      </div>
    </div>
  )
}