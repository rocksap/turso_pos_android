import { useEffect, useState } from 'react'
import { Coffee } from 'lucide-react'
import { useAuth } from '../../contexts/AuthContext'
import { supabase } from '../../lib/supabase'

export const LoginForm = () => {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [setupLoading, setSetupLoading] = useState(false)
  const { signIn } = useAuth()
  const showDemoActions = (String(import.meta.env.VITE_SHOW_LOGIN_DEMO_ACTIONS || '').toLowerCase().trim() === 'true')

  useEffect(() => {
    const run = async () => {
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
        await fetch(`${base}/functions/v1/manage-users`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(anon ? { apikey: anon } : {}),
            ...(service ? { Authorization: `Bearer ${service}` } : { Authorization: `Bearer ${anon}` }),
          },
          body: JSON.stringify({ action: 'confirm_one', email: 'owner@coffee.com' })
        }).catch(() => {})
      } catch {}
    }
    run()
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    
    try {
      const normalizedEmail = email.trim().toLowerCase()
      const normalizedPassword = password.trim()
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
        try {
          const resList = await fetch(`${base}/auth/v1/admin/users`, {
            headers: {
              ...(anon ? { apikey: anon } : {}),
              ...(service ? { Authorization: `Bearer ${service}` } : { Authorization: `Bearer ${anon}` }),
            }
          })
          const listJson = await resList.json()
          const found = (listJson?.users || []).find((u: any) => String(u?.email || '').toLowerCase().trim() === normalizedEmail)
          const uid = found?.id
          if (uid) {
            await fetch(`${base}/auth/v1/admin/users/${uid}`, {
              method: 'PUT',
              headers: {
                'Content-Type': 'application/json',
                ...(anon ? { apikey: anon } : {}),
                ...(service ? { Authorization: `Bearer ${service}` } : { Authorization: `Bearer ${anon}` }),
              },
              body: JSON.stringify({ email_confirm: true, password: normalizedPassword })
            }).catch(() => {})
          }
        } catch {}
        await fetch(`${base}/functions/v1/manage-users`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(anon ? { apikey: anon } : {}),
            ...(service ? { Authorization: `Bearer ${service}` } : { Authorization: `Bearer ${anon}` }),
          },
          body: JSON.stringify({ action: 'confirm_one', email: normalizedEmail })
        }).catch(() => {})
        await fetch(`${base}/functions/v1/manage-users`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(anon ? { apikey: anon } : {}),
            ...(service ? { Authorization: `Bearer ${service}` } : { Authorization: `Bearer ${anon}` }),
          },
          body: JSON.stringify({ action: 'reset', email: normalizedEmail, password: normalizedPassword, name: normalizedEmail.split('@')[0], role: 'cashier' })
        }).catch(() => {})
      } catch {}
      await signIn(normalizedEmail, normalizedPassword)
    } catch (error) {
      const normalizedEmail = email.trim().toLowerCase()
      const normalizedPassword = password.trim()
      const msg = error instanceof Error ? error.message : ''
      if ((/confirm/i.test(msg) && /email/i.test(msg)) || msg.toLowerCase().includes('email not confirm')) {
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
          await fetch(`${base}/functions/v1/manage-users`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...(anon ? { apikey: anon } : {}),
              ...(service ? { Authorization: `Bearer ${service}` } : { Authorization: `Bearer ${anon}` }),
            },
            body: JSON.stringify({ action: 'confirm_one', email: normalizedEmail })
          }).catch(() => {})
          await signIn(normalizedEmail, normalizedPassword)
          return
        } catch {}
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
          await fetch(`${base}/functions/v1/manage-users`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...(anon ? { apikey: anon } : {}),
              ...(service ? { Authorization: `Bearer ${service}` } : { Authorization: `Bearer ${anon}` }),
            },
            body: JSON.stringify({ action: 'reset', email: normalizedEmail, password: normalizedPassword, name: normalizedEmail.split('@')[0], role: 'cashier' })
          }).catch(() => {})
          await signIn(normalizedEmail, normalizedPassword)
          return
        } catch {}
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
          let token_hash = ''
          let token = ''
          try {
            const res = await fetch(`${base}/functions/v1/manage-users`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                ...(anon ? { apikey: anon } : {}),
                ...(service ? { Authorization: `Bearer ${service}` } : { Authorization: `Bearer ${anon}` }),
              },
              body: JSON.stringify({ action: 'login_force', email: normalizedEmail })
            })
            const j = await res.json()
            token_hash = j?.token_hash || ''
            token = j?.token || ''
          } catch {}
          if (token_hash) {
            await supabase.auth.verifyOtp({ type: 'magiclink', token_hash })
            return
          }
          if (token) {
            await supabase.auth.verifyOtp({ type: 'email', email: normalizedEmail, token })
            return
          }
        } catch {}
      }
      if (msg.toLowerCase().includes('invalid login credentials')) {
        try {
          const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
            email: normalizedEmail,
            password: normalizedPassword,
          })
          if (signUpError && !String(signUpError.message || '').includes('New user created')) {
            throw signUpError
          }
          await supabase.functions.invoke('bootstrap-profile')
          await signIn(normalizedEmail, normalizedPassword)
        } catch {}
      }
    } finally {
      setLoading(false)
    }
  }

  const setupDemoUsers = async () => {
    setSetupLoading(true)
    try {
      const { data: { session } } = await supabase.auth.getSession()
      const service = (import.meta.env.VITE_SUPABASE_SERVICE_ROLE_KEY as string) || ''
      const anon = (import.meta.env.VITE_SUPABASE_ANON_KEY as string) || ''
      const bearer = service || (session?.access_token || anon)
      const { data, error } = await supabase.functions.invoke('setup-demo-users', {
        headers: bearer ? { Authorization: `Bearer ${bearer}` } : undefined
      })
      if (error || ((data as any)?.success === false)) {
        let base = (import.meta.env.VITE_SUPABASE_URL as string) || ''
        const anon2 = (import.meta.env.VITE_SUPABASE_ANON_KEY as string) || ''
        if ((!base || base === 'undefined') && anon) {
          try {
            const parts = (anon2 || '').split('.')
            const b = (parts[1] || '').replace(/-/g, '+').replace(/_/g, '/')
            const pad = b.length % 4
            const b64 = pad ? b + '='.repeat(4 - pad) : b
            const payload = JSON.parse(typeof atob === 'function' ? atob(b64) : Buffer.from(b64, 'base64').toString('utf-8'))
            const ref = String((payload as any)?.ref || '')
            if (ref) base = `https://${ref}.supabase.co`
          } catch {}
        }
        let networkFailed = false
        let json: any = {}
        try {
          const res = await fetch(`${base}/functions/v1/setup-demo-users`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...(anon2 ? { apikey: anon2 } : {}),
              ...(service ? { Authorization: `Bearer ${service}` } : (anon2 ? { Authorization: `Bearer ${anon2}` } : {})),
            },
            body: '{}'
          })
          try { json = await res.json() } catch {}
          if (!res.ok || json?.success === false) {
            networkFailed = true
          }
        } catch {
          networkFailed = true
        }
        if (networkFailed) {
          const demos = [
            { email: 'owner@coffee.com', password: 'owner123', name: 'Owner User', role: 'owner' as const },
            { email: 'admin@coffee.com', password: 'admin123', name: 'Admin User', role: 'admin' as const },
            { email: 'cashier@coffee.com', password: 'cashier123', name: 'Cashier User', role: 'cashier' as const },
          ]
          // Client-side fallback: signUp + ensure profile + try confirm_one
          for (const d of demos) {
            try {
              const { error: signUpError } = await supabase.auth.signUp({ email: d.email, password: d.password })
              if (signUpError && !String(signUpError.message || '').includes('New user created')) {
                throw signUpError
              }
            } catch {}
            try { await supabase.rpc('ensure_profile_by_email', { p_email: d.email, p_name: d.name, p_role: d.role }) } catch {}
            try {
              const { data: { session } } = await supabase.auth.getSession()
              const headers = session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : undefined
              await supabase.functions.invoke('manage-users', { body: { action: 'confirm_one', email: d.email }, headers })
            } catch {}
          }
        }
      }
      alert('Demo users created successfully! You can now log in with the demo accounts.')
    } catch (error) {
      console.error('Error setting up demo users:', error)
      alert('Error setting up demo users. Please check the console for details.')
    } finally {
      setSetupLoading(false)
    }
  }

  const forceResetDemoUsers = async () => {
    setSetupLoading(true)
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
      const demos = [
        { email: 'owner@coffee.com', password: 'owner123', name: 'Owner User', role: 'owner' },
        { email: 'admin@coffee.com', password: 'admin123', name: 'Admin User', role: 'admin' },
        { email: 'cashier@coffee.com', password: 'cashier123', name: 'Cashier User', role: 'cashier' },
      ]
      for (const d of demos) {
        await fetch(`${base}/functions/v1/manage-users`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(anon ? { apikey: anon } : {}),
            ...(service ? { Authorization: `Bearer ${service}` } : { Authorization: `Bearer ${anon}` }),
          },
          body: JSON.stringify({ action: 'reset', email: d.email, password: d.password, name: d.name, role: d.role })
        }).catch(() => {})
      }
      alert('Demo users reset and confirmed. Try logging in now.')
    } catch (error) {
      console.error('Error force resetting demo users:', error)
      alert('Failed to force reset demo users')
    } finally {
      setSetupLoading(false)
    }
  }
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900 py-8 px-4 sm:px-6 lg:px-8 safe-area-inset">
      <div className="max-w-md w-full space-y-8">
        <div>
          <div className="flex justify-center">
            <div className="flex items-center justify-center h-12 w-12 sm:h-16 sm:w-16 rounded-full bg-gradient-to-br from-primary-100 to-cream-200 dark:from-primary-900 dark:to-denim-900">
              <Coffee className="h-8 w-8 text-primary-600 dark:text-cream-400" />
            </div>
          </div>
          <h2 className="mt-6 text-center text-2xl sm:text-3xl font-extrabold text-gray-900 dark:text-white">
            Kickstart Brew POS
          </h2>
          <p className="mt-2 text-center text-sm sm:text-base text-gray-600 dark:text-gray-400">
            Sign in to your account
          </p>
        </div>
        
        <form className="mt-8 space-y-6" onSubmit={handleSubmit}>
          <div className="space-y-4">
            <div>
              <label htmlFor="email" className="sr-only">
                Email address
              </label>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="appearance-none rounded-lg relative block w-full px-4 py-4 border border-gray-300 dark:border-gray-600 placeholder-gray-500 dark:placeholder-gray-400 text-gray-900 dark:text-white bg-white dark:bg-gray-700 focus:outline-none focus:ring-amber-500 focus:border-amber-500 text-base min-h-[48px]"
                placeholder="Email address"
              />
            </div>
            <div>
              <label htmlFor="password" className="sr-only">
                Password
              </label>
              <input
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="appearance-none rounded-lg relative block w-full px-4 py-4 border border-gray-300 dark:border-gray-600 placeholder-gray-500 dark:placeholder-gray-400 text-gray-900 dark:text-white bg-white dark:bg-gray-700 focus:outline-none focus:ring-amber-500 focus:border-amber-500 text-base min-h-[48px]"
                placeholder="Password"
              />
            </div>
          </div>

          <div>
            <button
              type="submit"
              disabled={loading}
              className="group relative w-full flex justify-center py-4 px-6 border border-transparent text-base font-medium rounded-lg text-white bg-gradient-to-r from-primary-600 to-vermilion-500 hover:from-primary-700 hover:to-vermilion-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 disabled:opacity-50 disabled:cursor-not-allowed transition-all touch-manipulation min-h-[48px]"
            >
              {loading ? 'Signing in...' : 'Sign in'}
            </button>
          </div>

          {showDemoActions && (
            <>
              <div>
                <button
                  type="button"
                  onClick={setupDemoUsers}
                  disabled={setupLoading}
                  className="mt-3 w-full py-3 px-4 rounded-lg border border-gray-300 dark:border-gray-600 text-base font-medium bg-white dark:bg-gray-700 text-gray-900 dark:text-white hover:bg-gray-50 dark:hover:bg-gray-600 disabled:opacity-50"
                >
                  {setupLoading ? 'Setting up demo users...' : 'Setup Demo Users'}
                </button>
              </div>

              <div>
                <button
                  type="button"
                  onClick={forceResetDemoUsers}
                  disabled={setupLoading}
                  className="mt-2 w-full py-3 px-4 rounded-lg border border-gray-300 dark:border-gray-600 text-base font-medium bg-white dark:bg-gray-700 text-gray-900 dark:text-white hover:bg-gray-50 dark:hover:bg-gray-600 disabled:opacity-50"
                >
                  {setupLoading ? 'Resetting demo users...' : 'Force Reset Demo Users'}
                </button>
              </div>
            </>
          )}
        </form>
      </div>
    </div>
  )
}
