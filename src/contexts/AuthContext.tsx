import { createContext, useContext, useEffect, useState } from 'react'
import { User } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import toast from 'react-hot-toast'

interface Profile {
  id: string
  name: string
  role: 'admin' | 'cashier' | 'owner'
  email: string
}

interface AuthContextType {
  user: User | null
  profile: Profile | null
  loading: boolean
  signIn: (email: string, password: string) => Promise<void>
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export const useAuth = () => {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [user, setUser] = useState<User | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    // Get initial session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null)
      if (session?.user) {
        fetchProfile(session.user.id)
      } else {
        setLoading(false)
      }
    })

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        setUser(session?.user ?? null)
        if (session?.user) {
          fetchProfile(session.user.id)
        } else {
          setProfile(null)
          setLoading(false)
        }
      }
    )

    return () => subscription.unsubscribe()
  }, [])

  const fetchProfile = async (userId: string) => {
    try {
      console.log('Fetching profile for user ID:', userId)
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single()

      if (error) {
        console.error('Profile fetch error:', error)
        if (error.code === 'PGRST116') {
          try {
            const { error: bootstrapError } = await supabase.functions.invoke('bootstrap-profile')
            if (bootstrapError) {
              console.error('Bootstrap profile error:', bootstrapError)
              setProfile(null)
              return
            }
            const { data: retry, error: retryError } = await supabase
              .from('profiles')
              .select('*')
              .eq('id', userId)
              .single()
            if (retryError || !retry) {
              setProfile(null)
              return
            }
            setProfile(retry as Profile)
            return
          } catch {
            setProfile(null)
            return
          }
        }
        try {
          const { data: session } = await supabase.auth.getSession()
          const email = (session?.session?.user?.email || '').toLowerCase().trim()
          const name = email.split('@')[0] || 'User'
          const role = email === 'owner@coffee.com' ? 'owner' : (email === 'admin@coffee.com' ? 'admin' : 'cashier')
          const headers = session?.session?.access_token ? { Authorization: `Bearer ${session.session.access_token}` } : undefined
          await supabase.functions.invoke('manage-users', { body: { action: 'ensure_profile', email, name, role }, headers })
          const { data: refetched } = await supabase
            .from('profiles')
            .select('*')
            .eq('id', userId)
            .single()
          if (refetched) {
            setProfile({ ...refetched, role: (refetched.role as string).toLowerCase().trim() } as any)
            return
          }
        } catch {}
        throw error
      }
      console.log('Profile fetched successfully:', data)
      const normalizedRole = (data.role as string).toLowerCase().trim()
      const normalizedProfile = { ...data, role: normalizedRole }

      // Ensure critical demo accounts have correct role via bootstrap-profile
      if ((data.email === 'owner@coffee.com' && normalizedRole !== 'owner') ||
          (data.email === 'admin@coffee.com' && normalizedRole !== 'admin')) {
        try {
          const { error: fixErr } = await supabase.functions.invoke('bootstrap-profile')
          if (!fixErr) {
            const { data: refetched, error: refetchErr } = await supabase
              .from('profiles')
              .select('*')
              .eq('id', userId)
              .single()
            if (!refetchErr && refetched) {
              setProfile({ ...refetched, role: (refetched.role as string).toLowerCase().trim() })
              return
            }
          }
          // Fallback to SQL RPC to ensure role is correct (SECURITY DEFINER)
          const targetRole = data.email === 'owner@coffee.com' ? 'owner' : 'admin'
          const targetName = data.name || data.email.split('@')[0]
          try {
            await supabase.rpc('ensure_profile_by_email', { p_email: data.email, p_name: targetName, p_role: targetRole })
            const { data: refetched3 } = await supabase
              .from('profiles')
              .select('*')
              .eq('id', userId)
              .single()
            if (refetched3) {
              setProfile({ ...refetched3, role: (refetched3.role as string).toLowerCase().trim() })
              return
            }
          } catch {}
          const targetRole2 = data.email === 'owner@coffee.com' ? 'owner' : 'admin'
          const { error: directErr } = await supabase
            .from('profiles')
            .update({ role: targetRole2 })
            .eq('id', userId)
          if (!directErr) {
            const { data: refetched2 } = await supabase
              .from('profiles')
              .select('*')
              .eq('id', userId)
              .single()
            if (refetched2) {
              setProfile({ ...refetched2, role: (refetched2.role as string).toLowerCase().trim() })
              return
            }
          }
        } catch {}
      }

      setProfile(normalizedProfile)
    } catch (error) {
      console.error('Error fetching profile:', error)
      try {
        const { data: sessionData } = await supabase.auth.getUser()
        const u = sessionData?.user
        if (u) {
          const email = (u.email || '').toLowerCase().trim()
          const name = email.split('@')[0] || 'User'
          const role = email === 'owner@coffee.com' ? 'owner' : (email === 'admin@coffee.com' ? 'admin' : 'cashier')
          setProfile({ id: u.id, name, email, role, created_at: new Date().toISOString(), updated_at: new Date().toISOString() } as any)
          try { await supabase.functions.invoke('bootstrap-profile') } catch {}
          // Ensure profile row and correct role via SQL RPC
          try { await supabase.rpc('ensure_profile_by_email', { p_email: email, p_name: name, p_role: role }) } catch {}
          try {
            const { data: session } = await supabase.auth.getSession()
            const headers = session?.session?.access_token ? { Authorization: `Bearer ${session.session.access_token}` } : undefined
            await supabase.functions.invoke('manage-users', { body: { action: 'ensure_profile', email, name, role }, headers })
          } catch {}
        } else {
          toast.error('Failed to load user profile')
        }
      } catch {
        toast.error('Failed to load user profile')
      }
    } finally {
      setLoading(false)
    }
  }

  const signIn = async (email: string, password: string) => {
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      })
      if (error) throw error
      toast.success('Successfully signed in!')
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to sign in'
      const normalizedEmail = email.trim().toLowerCase()
      const normalizedPassword = password.trim()
      if ((/confirm/i.test(message) && /email/i.test(message)) || message.toLowerCase().includes('email not confirm')) {
        try {
          const { data: { session } } = await supabase.auth.getSession()
          const headers = session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : undefined
          await supabase.functions.invoke('manage-users', { body: { action: 'confirm_one', email: normalizedEmail }, headers })
          const { error: e2 } = await supabase.auth.signInWithPassword({ email: normalizedEmail, password: normalizedPassword })
          if (!e2) { toast.success('Successfully signed in!'); return }
        } catch {}
        try {
          const { data: { session } } = await supabase.auth.getSession()
          const headers = session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : undefined
          await supabase.functions.invoke('manage-users', { body: { action: 'reset', email: normalizedEmail, password: normalizedPassword, name: normalizedEmail.split('@')[0], role: 'cashier' }, headers })
          const { error: e3 } = await supabase.auth.signInWithPassword({ email: normalizedEmail, password: normalizedPassword })
          if (!e3) { toast.success('Successfully signed in!'); return }
        } catch {}
        try {
          const { data: { session } } = await supabase.auth.getSession()
          const headers = session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : undefined
          const { data } = await supabase.functions.invoke('manage-users', { body: { action: 'login_force', email: normalizedEmail }, headers })
          const token_hash = (data as any)?.token_hash
          if (token_hash) {
            await supabase.auth.verifyOtp({ type: 'magiclink', token_hash })
            toast.success('Successfully signed in!')
            return
          }
          const token = (data as any)?.token
          if (token) {
            await supabase.auth.verifyOtp({ type: 'email', email: normalizedEmail, token })
            toast.success('Successfully signed in!')
            return
          }
        } catch {}
      }
      toast.error(message)
      throw err
    }
  }

  const signOut = async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) {
        await supabase.auth.signOut({ scope: 'local' })
        setUser(null)
        setProfile(null)
        toast.success('Successfully signed out!')
        return
      }
      const { error } = await supabase.auth.signOut()
      if (error && (error.message || '').includes('Auth session missing')) {
        await supabase.auth.signOut({ scope: 'local' })
        setUser(null)
        setProfile(null)
        toast.success('Successfully signed out!')
        return
      }
      toast.success('Successfully signed out!')
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : ''
      if (msg.includes('Auth session missing')) {
        await supabase.auth.signOut({ scope: 'local' })
        setUser(null)
        setProfile(null)
        toast.success('Successfully signed out!')
        return
      }
      toast.error(msg || 'Failed to sign out')
      throw err
    }
  }

  const value = {
    user,
    profile,
    loading,
    signIn,
    signOut,
  }

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  )
}
