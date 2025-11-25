import { useState, useEffect } from 'react'
import { Plus, Edit2, Trash2, User, Shield, Crown, RefreshCw, AlertCircle } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import toast from 'react-hot-toast'

interface UserProfile {
  id: string
  name: string
  email: string
  role: 'admin' | 'cashier' | 'owner'
  created_at: string
  updated_at: string
  confirmed?: boolean
}

const roles = [
  { value: 'cashier', label: 'Cashier', icon: User, color: 'text-blue-600' },
  { value: 'admin', label: 'Admin', icon: Shield, color: 'text-green-600' },
  { value: 'owner', label: 'Owner', icon: Crown, color: 'text-purple-600' },
]

export const UserManagement = () => {
  const [users, setUsers] = useState<UserProfile[]>([])
  const [loading, setLoading] = useState(true)
  const [isAddingNew, setIsAddingNew] = useState(false)
  const [editingUser, setEditingUser] = useState<UserProfile | null>(null)
  const [saving, setSaving] = useState(false)
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    role: 'cashier' as 'admin' | 'cashier' | 'owner',
  })
  const { user, profile } = useAuth()

  useEffect(() => {
    fetchUsers()
  }, [])

  const fetchUsers = async () => {
    setLoading(true)
    try {
      // Prefer RPC to bypass RLS via SECURITY DEFINER
      const { data: rpcAll, error: rpcAllErr } = await supabase.rpc('list_profiles_all')
      if (!rpcAllErr && Array.isArray(rpcAll)) {
        const normalizedRPCAll = (rpcAll as UserProfile[]).map(u => {
          const email = (u.email || '').toLowerCase().trim()
          const role = (u.role || 'cashier').toLowerCase().trim() as UserProfile['role']
          const effectiveRole = (email === 'owner@coffee.com') ? 'owner' : (email === 'admin@coffee.com' ? 'admin' : role)
          return { ...u, role: effectiveRole }
        })
        setUsers(normalizedRPCAll)
        return
      }

      // Function-first: complete list via service role
      const { data: { session } } = await supabase.auth.getSession()
      const { data: edgeFunctionData, error: efError } = await supabase.functions.invoke('get-users', {
        headers: session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : undefined
      })
      if (!efError && edgeFunctionData && (edgeFunctionData as any).users) {
        const normalizedEF = (edgeFunctionData.users as UserProfile[]).map(u => {
          const email = (u.email || '').toLowerCase().trim()
          const role = (u.role || 'cashier').toLowerCase().trim() as UserProfile['role']
          const effectiveRole = (email === 'owner@coffee.com') ? 'owner' : (email === 'admin@coffee.com' ? 'admin' : role)
          return { ...u, role: effectiveRole }
        })
        setUsers(normalizedEF)
        return
      }

      const { data: rpcData, error: rpcError } = await supabase.rpc('list_profiles')
      if (!rpcError && Array.isArray(rpcData)) {
        const normalizedRPC = (rpcData as UserProfile[]).map(u => {
          const email = (u.email || '').toLowerCase().trim()
          const role = (u.role || 'cashier').toLowerCase().trim() as UserProfile['role']
          const effectiveRole = (email === 'owner@coffee.com') ? 'owner' : (email === 'admin@coffee.com' ? 'admin' : role)
          return { ...u, role: effectiveRole }
        })
        setUsers(normalizedRPC)
        return
      }

      // Fallback: direct query
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .order('created_at', { ascending: false })
      if (error) throw error
      const normalized = (data || []).map((u: UserProfile) => {
        const email = (u.email || '').toLowerCase().trim()
        const role = (u.role || 'cashier').toLowerCase().trim() as UserProfile['role']
        const effectiveRole = (email === 'owner@coffee.com') ? 'owner' : (email === 'admin@coffee.com' ? 'admin' : role)
        return { ...u, role: effectiveRole }
      })
      setUsers(normalized)

    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Unknown error'
      toast.error(`Failed to load users: ${message}`)
    } finally {
      setLoading(false)
    }
  }

  const createDemoUsers = async () => {
    setLoading(true)
    try {
      const { data: { session } } = await supabase.auth.getSession()
      const { data, error } = await supabase.functions.invoke('setup-demo-users', {
        headers: session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : undefined
      })
      
      if (error || ((data as any)?.success === false)) {
        const demos = [
          { email: 'admin@coffee.com', password: 'admin123', name: 'Admin User', role: 'admin' as const },
          { email: 'cashier@coffee.com', password: 'cashier123', name: 'Cashier User', role: 'cashier' as const },
          { email: 'owner@coffee.com', password: 'owner123', name: 'Owner User', role: 'owner' as const },
        ]
        const { data: { session } } = await supabase.auth.getSession()
        const headers = session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : undefined
        for (const d of demos) {
          const { error: recreateErr } = await supabase.functions.invoke('manage-users', {
            body: { action: 'recreate', email: d.email, password: d.password, name: d.name, role: d.role },
            headers
          })
          if (recreateErr) throw recreateErr
        }
      }
      await new Promise(resolve => setTimeout(resolve, 1000))
      await fetchUsers()
      toast.success('Demo users setup completed!')
      console.log('Demo users setup result:', data)
      
    } catch (error: any) {
      console.error('Error setting up demo users:', error)
      toast.error(error.message || 'Failed to setup demo users')
    } finally {
      setLoading(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)

    try {
      if (editingUser) {
        // update user path: jangan destruktur 'data' jika tidak dipakai
        const { data: { session } } = await supabase.auth.getSession()
        const { error, data: resp } = await supabase.functions.invoke('manage-users', {
          body: {
            action: 'update',
            userId: editingUser.id,
            name: formData.name.trim(),
            role: formData.role,
          },
          headers: session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : undefined
        })
        if (error || ((resp as any)?.success === false)) {
          const { error: rpcErr } = await supabase.rpc('update_profile_role_name', {
            uid: editingUser.id,
            p_name: formData.name.trim(),
            p_role: formData.role,
          })
          if (rpcErr) throw new Error(rpcErr.message)
        }
        toast.success('User updated successfully')
      } else {
        const normalizedEmail = formData.email.trim().toLowerCase()
        const normalizedPassword = formData.password.trim()
        const normalizedName = formData.name.trim()

        if (normalizedPassword.length < 6) {
          toast.error('Password must be at least 6 characters')
          setSaving(false)
          return
        }

        // create user path: hanya ambil 'error' agar tidak ada warning unused 'data'
        const { data: { session } } = await supabase.auth.getSession()
        const { error, data: resp } = await supabase.functions.invoke('manage-users', {
          body: {
            action: 'create',
            name: normalizedName,
            email: normalizedEmail,
            password: normalizedPassword,
            role: formData.role,
          },
          headers: session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : undefined
        })
        if (error || ((resp as any)?.success === false)) {
          const serverMsg = String((resp as any)?.error || '')
          if (serverMsg.includes('Server configuration error') || serverMsg.includes('Missing environment variables')) {
            toast.error('Konfigurasi Edge Function belum diisi: SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY')
          }
          // Fallback: client-side signUp then server-side reset to confirm & upsert profile
          const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
            email: normalizedEmail,
            password: normalizedPassword,
          })
          if (signUpError && !String(signUpError.message || '').includes('New user created')) {
            throw new Error(signUpError.message || 'Failed to sign up user')
          }
          try {
            const headers = session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : undefined
            await supabase.functions.invoke('manage-users', { body: { action: 'reset', email: normalizedEmail, password: normalizedPassword, name: normalizedName, role: formData.role }, headers })
          } catch {}
          try {
            const uid = (signUpData as any)?.user?.id
            if (uid) {
              await supabase
                .from('profiles')
                .upsert({ id: uid, name: normalizedName, email: normalizedEmail, role: formData.role }, { onConflict: 'id' })
            }
          } catch {}
          try {
            await supabase.rpc('ensure_profile_by_email', { p_email: normalizedEmail, p_name: normalizedName, p_role: formData.role })
          } catch {}
          try {
            const { data: { session } } = await supabase.auth.getSession()
            const headers = session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : undefined
            await supabase.functions.invoke('manage-users', { body: { action: 'ensure_profile', email: normalizedEmail, name: normalizedName, role: formData.role }, headers })
          } catch {}
          // defer success until verification
        } else {
          try {
            await supabase.rpc('ensure_profile_by_email', { p_email: normalizedEmail, p_name: normalizedName, p_role: formData.role })
          } catch {}
          try {
            const { data: { session } } = await supabase.auth.getSession()
            const headers = session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : undefined
            await supabase.functions.invoke('manage-users', { body: { action: 'ensure_profile', email: normalizedEmail, name: normalizedName, role: formData.role }, headers })
          } catch {}
          // defer success until verification
        }
        try {
          const { data: { session } } = await supabase.auth.getSession()
          const headers = session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : undefined
          await supabase.functions.invoke('manage-users', { body: { action: 'recreate', email: normalizedEmail, password: normalizedPassword, name: normalizedName, role: formData.role }, headers })
        } catch {}
        try {
          let attempt = 0
          let found = false
          while (attempt < 3 && !found) {
            const { data: rpcAll } = await supabase.rpc('list_profiles_all')
            const match = Array.isArray(rpcAll) ? (rpcAll as any[]).find(u => String(u.email || '').toLowerCase().trim() === normalizedEmail) : null
            found = !!match
            if (!found) await new Promise(r => setTimeout(r, 500))
            attempt++
          }
          if (!found) {
            try { await supabase.rpc('ensure_profile_by_email', { p_email: normalizedEmail, p_name: normalizedName, p_role: formData.role }) } catch {}
            const { data: rpcAll2 } = await supabase.rpc('list_profiles_all')
            const match2 = Array.isArray(rpcAll2) ? (rpcAll2 as any[]).find(u => String(u.email || '').toLowerCase().trim() === normalizedEmail) : null
            if (!match2) {
              const { data: { session } } = await supabase.auth.getSession()
              const headers = session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : undefined
              try { await supabase.functions.invoke('manage-users', { body: { action: 'ensure_profile', email: normalizedEmail, name: normalizedName, role: formData.role }, headers }) } catch {}
            }
          }
          const { data: rpcFinal } = await supabase.rpc('list_profiles_all')
          const finalMatch = Array.isArray(rpcFinal) ? (rpcFinal as any[]).find(u => String(u.email || '').toLowerCase().trim() === normalizedEmail) : null
          if (finalMatch) {
            toast.success('User created successfully')
          } else {
            toast.error('Failed to create user in database')
          }
        } catch {}
        await fetchUsers()

      }

      resetForm()
      await fetchUsers()
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Unknown error'
      toast.error(`Failed to save user: ${message}`)
    } finally {
      setSaving(false)
    }
  }

  const [deletingId, setDeletingId] = useState<string | null>(null)

  const invokeEdge = async (fn: string, body: any) => {
    const { data: { session } } = await supabase.auth.getSession()
    const token = session?.access_token || ''
    let base = ''
    try {
      const parts = token.split('.')
      const b = parts[1]?.replace(/-/g, '+').replace(/_/g, '/') || ''
      const pad = b.length % 4
      const b64 = pad ? b + '='.repeat(4 - pad) : b
      const payload = JSON.parse(atob(b64))
      const iss = String(payload.iss || '')
      if (iss) base = iss.replace(/\/auth\/v1$/, '')
    } catch {}
    const res = await fetch(`${base}/functions/v1/${fn}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(body),
    })
    let json: any = {}
    try { json = await res.json() } catch {}
    return { status: res.status, json }
  }

  const handleDeleteUser = async (userId: string, email?: string) => {
    setDeletingId(userId)
    try {
      const { data: { session } } = await supabase.auth.getSession()
        if (email) {
          const cleanEmail = (email || '').trim().toLowerCase()
          const { data: delByEmail } = await supabase.functions.invoke('manage-users', { body: { action: 'delete_email', email: cleanEmail }, headers: session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : undefined })
          if (delByEmail && (delByEmail as any).success) {
            toast.success('User deleted successfully')
            await fetchUsers()
            return
          }
        }
        const { data: fnData, error } = await supabase.functions.invoke('manage-users', {
          body: { action: 'delete', userId },
          headers: session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : undefined
        })
        if (error || (fnData && (fnData as any).success === false)) {
        if (email) {
          const cleanEmail = (email || '').trim().toLowerCase()
          try {
            const { data: { session } } = await supabase.auth.getSession()
            const headers = session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : undefined
            await supabase.functions.invoke('manage-users', { body: { action: 'delete_email', email: cleanEmail }, headers })
          } catch {}
          try {
            await supabase.rpc('delete_profile_by_email', { p_email: cleanEmail })
          } catch {}
          try {
            const { data: { session } } = await supabase.auth.getSession()
            const headers = session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : undefined
            await supabase.functions.invoke('manage-users', { body: { action: 'delete_profile', email: cleanEmail }, headers })
          } catch {}
          try {
            const { data: row } = await supabase.from('profiles').select('id').eq('email', cleanEmail).maybeSingle()
            const uid = (row as any)?.id || userId
            if (uid) {
              await supabase.from('profiles').delete().eq('id', uid)
            } else {
              await supabase.from('profiles').delete().eq('email', cleanEmail)
            }
          } catch {}
        } else {
          try {
            const { data: { session } } = await supabase.auth.getSession()
            const headers = session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : undefined
            await supabase.functions.invoke('manage-users', { body: { action: 'delete_profile', userId }, headers })
          } catch {}
          try {
            await supabase.rpc('delete_profile_by_id', { p_id: userId })
          } catch {}
          try {
            await supabase.from('profiles').delete().eq('id', userId)
          } catch {}
        }
        const { data: { session } } = await supabase.auth.getSession()
        const token = session?.access_token || ''
        let base = ''
        try {
          const parts = token.split('.')
          const b = parts[1]?.replace(/-/g, '+').replace(/_/g, '/') || ''
          const pad = b.length % 4
          const b64 = pad ? b + '='.repeat(4 - pad) : b
          const payload = JSON.parse(atob(b64))
          const iss = String(payload.iss || '')
          if (iss) base = iss.replace(/\/auth\/v1$/, '')
        } catch {}
        const { data: { session: session2 } } = await supabase.auth.getSession()
        const res = await fetch(`${base}/functions/v1/manage-users`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {}),
          },
          body: JSON.stringify({ action: email ? 'delete_profile' : 'delete_profile', ...(email ? { email } : { userId }) }),
        })
        let json: any = {}
        try { json = await res.json() } catch {}
        // ignore failure of HTTP fallback; earlier function calls should have removed profile
      }
      try {
        if (email) {
          const cleanEmail = (email || '').trim().toLowerCase()
          const { data: row2 } = await supabase.from('profiles').select('id').eq('email', cleanEmail).maybeSingle()
          const uid2 = (row2 as any)?.id || userId
          if (uid2) {
            try { await supabase.rpc('delete_profile_by_id', { p_id: uid2 }) } catch {}
            await supabase.from('profiles').delete().eq('id', uid2)
          } else {
            try { await supabase.rpc('delete_profile_by_email', { p_email: cleanEmail }) } catch {}
            await supabase.from('profiles').delete().eq('email', cleanEmail)
          }
        } else {
          try { await supabase.rpc('delete_profile_by_id', { p_id: userId }) } catch {}
          await supabase.from('profiles').delete().eq('id', userId)
        }
      } catch {}
      // Verify deletion actually happened before success
      let exists = false
      try {
        if (email) {
          const cleanEmail = (email || '').trim().toLowerCase()
          const { data: chk } = await supabase.from('profiles').select('id').eq('email', cleanEmail).maybeSingle()
          exists = !!chk
        } else {
          const { data: chk } = await supabase.from('profiles').select('id').eq('id', userId).maybeSingle()
          exists = !!chk
        }
      } catch {}
      if (exists) {
        toast.error('Failed to delete user from database')
      } else {
        toast.success('User deleted successfully')
        await fetchUsers()
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Unknown error'
      toast.error(`Failed to delete user: ${message}`)
    } finally {
      setDeletingId(null)
    }
  }

  

  // Terima 2 argumen agar cocok dengan pemanggilan di JSX: handleDelete(user.id, user.email)
  const handleDelete = (userId: string, email?: string) => {
    void handleDeleteUser(userId, email)
  }
  const handleEdit = (user: UserProfile) => {
    setEditingUser(user)
    setFormData({
      name: user.name,
      email: user.email,
      password: '',
      role: user.role,
    })
    setIsAddingNew(true)
  }

  const resetForm = () => {
    setFormData({
      name: '',
      email: '',
      password: '',
      role: 'cashier',
    })
    setIsAddingNew(false)
    setEditingUser(null)
  }

  const getRoleInfo = (role: string) => {
    return roles.find(r => r.value === role) || roles[0]
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('id-ID', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  const email = (profile?.email || user?.email || '').toLowerCase().trim()
  const currentRole = (profile?.role || '').toLowerCase().trim()
  const effectiveRole = email === 'owner@coffee.com' ? 'owner' : (email === 'admin@coffee.com' ? 'admin' : (currentRole || 'cashier'))
  if (effectiveRole !== 'owner') {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center">
          <Crown className="h-12 w-12 mx-auto text-gray-400 mb-4" />
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
            Owner Access Only
          </h2>
          <p className="text-gray-600 dark:text-gray-400">
            User management is only available to business owners.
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
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
            User Management
          </h1>
          <p className="text-lg text-gray-600 dark:text-gray-400">
            Manage system users and their roles
          </p>
        </div>
        <div className="flex space-x-2">
          <button
            onClick={createDemoUsers}
            disabled={loading}
            className="bg-gradient-to-r from-denim-600 to-secondary-600 hover:from-denim-700 hover:to-secondary-700 text-white px-3 py-2 rounded-lg flex items-center space-x-2 transition-all shadow-lg"
          >
            <User className="h-4 w-4" />
            <span>Setup Demo Users</span>
          </button>
          <button
            onClick={async () => {
              try {
                const { data: { session } } = await supabase.auth.getSession()
                const headers = session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : undefined
                await supabase.functions.invoke('manage-users', { body: { action: 'confirm_all' }, headers })
                const emails = users.map(u => (u.email || '').toLowerCase().trim()).filter(Boolean)
                for (const email of emails) {
                  const role = users.find(u => (u.email || '').toLowerCase().trim() === email)?.role || 'cashier'
                  const defaultPw = role === 'owner' ? 'owner123' : (role === 'admin' ? 'admin123' : 'cashier123')
                  await supabase.functions.invoke('manage-users', { body: { action: 'reset', email, password: defaultPw, name: email.split('@')[0], role } })
                }
                toast.success('Semua user dikonfirmasi dan password diset')
              } catch (err: any) {
                toast.error(err?.message || 'Gagal memperbaiki login semua user')
              } finally {
                await fetchUsers()
              }
            }}
            disabled={loading}
            className="bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white px-3 py-2 rounded-lg flex items-center space-x-2 transition-all shadow-lg"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            <span>Fix All Logins</span>
          </button>
          <button
            onClick={fetchUsers}
            disabled={loading}
            className="bg-gradient-to-r from-secondary-600 to-denim-600 hover:from-secondary-700 hover:to-denim-700 disabled:opacity-50 text-white px-3 py-2 rounded-lg flex items-center space-x-2 transition-all shadow-lg"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            onClick={() => setIsAddingNew(true)}
            disabled={loading}
            className="bg-gradient-to-r from-primary-600 to-vermilion-500 hover:from-primary-700 hover:to-vermilion-600 text-white px-4 py-2 rounded-lg flex items-center space-x-2 transition-all shadow-lg"
          >
            <Plus className="h-4 w-4" />
            <span>Add New User</span>
          </button>
        </div>
      </div>

      {/* Info Banner */}
      <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
        <div className="flex items-start">
          <AlertCircle className="h-5 w-5 text-blue-600 dark:text-blue-400 mt-0.5 mr-3 flex-shrink-0" />
          <div className="text-sm">
            <p className="text-blue-800 dark:text-blue-200 font-medium mb-1">Demo Users Available:</p>
            <div className="text-blue-700 dark:text-blue-300 space-y-1">
              <div>• Owner: owner@coffee.com / owner123</div>
              <div>• Admin: admin@coffee.com / admin123</div>
              <div>• Cashier: cashier@coffee.com / cashier123</div>
            </div>
          </div>
        </div>
      </div>

      {/* Add/Edit Form */}
      {isAddingNew && (
        <div className="bg-white dark:bg-gray-700 rounded-lg shadow p-6">
          <h2 className="text-xl font-medium text-gray-900 dark:text-white mb-4">
            {editingUser ? 'Edit User' : 'Add New User'}
          </h2>
          
          <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-base font-medium text-gray-700 dark:text-gray-300 mb-1">
                Full Name *
              </label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="w-full rounded-lg border-gray-300 dark:border-gray-600 dark:bg-gray-600 dark:text-white focus:border-amber-500 focus:ring-amber-500"
                required
                disabled={saving}
              />
            </div>

            <div>
              <label className="block text-base font-medium text-gray-700 dark:text-gray-300 mb-1">
                Email Address *
              </label>
              <input
                type="email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
               pattern="^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$"
               title="Please enter a valid email address with a proper domain (e.g., user@example.com)"
                className="w-full rounded-lg border-gray-300 dark:border-gray-600 dark:bg-gray-600 dark:text-white focus:border-amber-500 focus:ring-amber-500"
                required
                disabled={!!editingUser || saving}
              />
              {editingUser && (
                <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                  Email cannot be changed after user creation
                </p>
              )}
            </div>

            {!editingUser && (
              <div>
                <label className="block text-base font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Password *
                </label>
                <input
                  type="password"
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  className="w-full rounded-lg border-gray-300 dark:border-gray-600 dark:bg-gray-600 dark:text-white focus:border-amber-500 focus:ring-amber-500"
                  required={!editingUser}
                  minLength={6}
                  disabled={saving}
                />
                <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                  Minimum 6 characters
                </p>
              </div>
            )}

            <div>
              <label className="block text-base font-medium text-gray-700 dark:text-gray-300 mb-1">
                Role *
              </label>
              <select
                value={formData.role}
                onChange={(e) => setFormData({ ...formData, role: e.target.value as any })}
                className="w-full rounded-lg border-gray-300 dark:border-gray-600 dark:bg-gray-600 dark:text-white focus:border-primary-500 focus:ring-primary-500"
                disabled={saving}
              >
                {roles.map((role) => (
                  <option key={role.value} value={role.value}>
                    {role.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2 flex space-x-3">
              <button
                type="submit"
                disabled={saving}
                className="bg-gradient-to-r from-primary-600 to-vermilion-500 hover:from-primary-700 hover:to-vermilion-600 disabled:opacity-50 text-white px-4 py-2 rounded-lg transition-all shadow-lg flex items-center space-x-2"
              >
                {saving && <RefreshCw className="h-4 w-4 animate-spin" />}
                <span>{saving ? 'Saving...' : editingUser ? 'Update User' : 'Create User'}</span>
              </button>
              <button
                type="button"
                onClick={resetForm}
                disabled={saving}
                className="bg-gray-300 hover:bg-gray-400 dark:bg-gray-600 dark:hover:bg-gray-500 text-gray-700 dark:text-gray-300 px-4 py-2 rounded-lg transition-colors"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Users Table */}
      <div className="bg-white dark:bg-gray-700 rounded-lg shadow overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-600">
          <h3 className="text-lg font-medium text-gray-900 dark:text-white">
            System Users ({users.length})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-600">
            <thead className="bg-gray-50 dark:bg-gray-600">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                  User
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                  Role
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                  Created
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                  Updated
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="bg-white dark:bg-gray-700 divide-y divide-gray-200 dark:divide-gray-600">
              {users.map((user) => {
                const roleInfo = getRoleInfo(user.role)
                const RoleIcon = roleInfo.icon
                
                return (
                  <tr key={user.id}>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div>
                        <div className="text-sm font-medium text-gray-900 dark:text-white">
                          {user.name}
                        </div>
                        <div className="text-sm text-gray-500 dark:text-gray-400">
                          {user.email}
                        </div>
                        {user.confirmed === false && (
                          <div className="text-xs text-red-600 dark:text-red-400 mt-1">Unconfirmed</div>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center">
                        <RoleIcon className={`h-4 w-4 mr-2 ${roleInfo.color}`} />
                        <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                          user.role === 'owner' 
                            ? 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200'
                            : user.role === 'admin'
                            ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200'
                            : 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200'
                        }`}>
                          {roleInfo.label}
                        </span>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 dark:text-white">
                      {formatDate(user.created_at)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 dark:text-white">
                      {formatDate(user.updated_at)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                      <div className="flex space-x-2">
                        <button
                          onClick={() => handleEdit(user)}
                          className="text-primary-600 hover:text-primary-700 dark:text-cream-400 dark:hover:text-cream-300"
                          title="Edit user"
                        >
                          <Edit2 className="h-4 w-4" />
                        </button>
                        
                        {user.id !== profile?.id && (
                          <button
                            onClick={() => handleDelete(user.id, user.email)}
                            disabled={deletingId === user.id}
                            className="btn btn-danger"
                          >
                            {deletingId === user.id ? 'Deleting...' : 'Delete'}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>

      {users.length === 0 && (
        <div className="text-center text-gray-500 dark:text-gray-400 py-12">
          <User className="h-12 w-12 mx-auto mb-4 opacity-50" />
          <p>No users found. Click "Setup Demo Users" to get started.</p>
        </div>
      )}
    </div>
  )
}
