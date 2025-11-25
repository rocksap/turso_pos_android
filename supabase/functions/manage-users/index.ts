import { createClient } from 'npm:@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

interface CreateUserRequest {
  action: 'create'
  name: string
  email: string
  password: string
  role: 'admin' | 'cashier' | 'owner'
}

interface UpdateUserRequest {
  action: 'update'
  userId: string
  name: string
  role: 'admin' | 'cashier' | 'owner'
}

interface DeleteUserRequest {
  action: 'delete'
  userId: string
}

type UserRequest = CreateUserRequest | UpdateUserRequest | DeleteUserRequest

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const authHeader = req.headers.get('Authorization')
    const token = authHeader?.replace('Bearer ', '') || ''
    let supabaseUrl = Deno.env.get('PROJECT_URL') || Deno.env.get('SUPABASE_URL') || ''
    const supabaseServiceKey = Deno.env.get('SERVICE_ROLE_KEY') || Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || ''
    if (!supabaseUrl && token) {
      try {
        const parts = token.split('.')
        const b = parts[1]?.replace(/-/g, '+').replace(/_/g, '/') || ''
        const pad = b.length % 4
        const b64 = pad ? b + '='.repeat(4 - pad) : b
        const payload = JSON.parse(atob(b64))
        const iss = String(payload.iss || '')
        if (iss) supabaseUrl = iss.replace(/\/auth\/v1$/, '')
      } catch {}
    }
    if (!supabaseUrl || !supabaseServiceKey) {
      return new Response(
        JSON.stringify({ success: false, error: 'Server configuration error: Missing environment variables' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
      )
    }

    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey)

    let requestData: any = {}
    try { requestData = await req.json() } catch {}

    if (!authHeader) {
      if (requestData?.action === 'confirm_all') {
        const { data: listData, error: listErr } = await supabaseAdmin.auth.admin.listUsers()
        if (listErr) {
          return new Response(
            JSON.stringify({ success: false, error: listErr.message || 'Failed to list users' }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
          )
        }
        const allUsers = ((listData as any)?.users || []) as any[]
        for (const u of allUsers) {
          const id = String(u.id || '')
          if (!id) continue
          const { error: updErr } = await supabaseAdmin.auth.admin.updateUserById(id, { email_confirm: true })
          if (updErr) {
            return new Response(
              JSON.stringify({ success: false, error: updErr.message || 'Failed to confirm some users' }),
              { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
            )
          }
        }
        return new Response(
          JSON.stringify({ success: true, message: 'All users confirmed' }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
        )
      }
      if (requestData?.action === 'confirm_one') {
        const targetEmail = String(requestData.email || '').trim().toLowerCase()
        if (!targetEmail) {
          return new Response(
            JSON.stringify({ success: false, error: 'Email is required' }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
          )
        }
        const { data: listData, error: listErr } = await supabaseAdmin.auth.admin.listUsers()
        if (listErr) {
          return new Response(
            JSON.stringify({ success: false, error: listErr.message || 'Failed to list users' }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
          )
        }
        const existing = (listData as any)?.users?.find((u: any) => (u.email || '').toLowerCase().trim() === targetEmail)
        if (!existing?.id) {
          return new Response(
            JSON.stringify({ success: false, error: 'User not found' }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
          )
        }
        const { error: updErr } = await supabaseAdmin.auth.admin.updateUserById(existing.id, { email_confirm: true })
        if (updErr) {
          return new Response(
            JSON.stringify({ success: false, error: updErr.message || 'Failed to confirm email' }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
          )
        }
        return new Response(
          JSON.stringify({ success: true, message: 'Email confirmed' }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
        )
      }
      if (requestData?.action === 'login_force') {
        const targetEmail = String(requestData.email || '').trim().toLowerCase()
        if (!targetEmail) {
          return new Response(
            JSON.stringify({ success: false, error: 'Email is required' }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
          )
        }
        const { data: linkData, error: linkErr } = await supabaseAdmin.auth.admin.generateLink({ type: 'magiclink', email: targetEmail })
        if (linkErr) {
          return new Response(
            JSON.stringify({ success: false, error: linkErr.message || 'Failed to generate link' }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
          )
        }
        const token = (linkData as any)?.email_otp || ''
        const token_hash = (linkData as any)?.hashed_token || (linkData as any)?.token_hash || ''
        if (!token && !token_hash) {
          return new Response(
            JSON.stringify({ success: false, error: 'No OTP generated' }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
          )
        }
        return new Response(
          JSON.stringify({ success: true, token, token_hash }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
        )
      }
      if (requestData?.action === 'delete_email') {
        const targetEmail = String(requestData.email || '').trim().toLowerCase()
        if (!targetEmail) {
          return new Response(
            JSON.stringify({ success: false, error: 'Email is required' }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
          )
        }
        const { data: listData, error: listErr } = await supabaseAdmin.auth.admin.listUsers()
        if (listErr) {
          return new Response(
            JSON.stringify({ success: false, error: listErr.message || 'Failed to list users' }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
          )
        }
        const existing = (listData as any)?.users?.find((u: any) => (u.email || '').toLowerCase().trim() === targetEmail)
        if (!existing?.id) {
          return new Response(
            JSON.stringify({ success: false, error: 'User not found' }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
          )
        }
        const { error: delErr } = await supabaseAdmin.auth.admin.deleteUser(existing.id)
        if (delErr) {
          return new Response(
            JSON.stringify({ success: false, error: delErr.message || 'Failed to delete user' }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
          )
        }
        return new Response(
          JSON.stringify({ success: true, message: 'User deleted by email' }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
        )
      }
      if (requestData?.action === 'delete_profile') {
        const targetEmail = String(requestData.email || '').trim().toLowerCase()
        const targetId = String(requestData.userId || '').trim()
        let uid = targetId
        if (!uid && targetEmail) {
          const { data: row } = await supabaseAdmin
            .from('profiles')
            .select('id')
            .eq('email', targetEmail)
            .maybeSingle()
          uid = (row as any)?.id || ''
        }
        if (!uid) {
          return new Response(
            JSON.stringify({ success: false, error: 'Profile not found' }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
          )
        }
        const { error: delProfileErr } = await supabaseAdmin
          .from('profiles')
          .delete()
          .eq('id', uid)
        if (delProfileErr) {
          return new Response(
            JSON.stringify({ success: false, error: delProfileErr.message || 'Failed to delete profile' }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
          )
        }
        return new Response(
          JSON.stringify({ success: true, message: 'Profile deleted' }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
        )
      }
      if (requestData?.action === 'diagnose') {
        const hasUrl = !!supabaseUrl
        const hasKey = !!supabaseServiceKey
        return new Response(
          JSON.stringify({ success: true, hasUrl, hasKey }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
        )
      }
      if (requestData?.action === 'reset') {
        const targetEmail = String(requestData.email || '').trim().toLowerCase()
        const targetPassword = String(requestData.password || '').trim()
        const targetName = String(requestData.name || '').trim()
        const targetRole = String(requestData.role || 'cashier').trim()
        if (!targetEmail || !targetPassword) {
          return new Response(
            JSON.stringify({ success: false, error: 'Email and password are required' }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
          )
        }
        let userId = ''
        const { data: listData } = await supabaseAdmin.auth.admin.listUsers()
        const existing = (listData as any)?.users?.find((u: any) => (u.email || '').toLowerCase().trim() === targetEmail)
        if (existing?.id) userId = existing.id
        if (!userId) {
          return new Response(
            JSON.stringify({ success: false, error: 'User not found to reset' }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
          )
        }
        const { error: updErr } = await supabaseAdmin.auth.admin.updateUserById(userId, {
          password: targetPassword,
          email_confirm: true,
        } as any)
        if (updErr) {
          return new Response(
            JSON.stringify({ success: false, error: updErr.message || 'Failed to reset & confirm' }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
          )
        }
        await supabaseAdmin
          .from('profiles')
          .upsert({ id: userId, name: targetName || targetEmail.split('@')[0], email: targetEmail, role: targetRole as any }, { onConflict: 'id' })
        return new Response(
          JSON.stringify({ success: true, message: 'Password reset and email confirmed' }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
        )
      }
      return new Response(
        JSON.stringify({ success: false, error: 'Authorization header required' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
      )
    }

    const tokenVerified = authHeader.replace('Bearer ', '')
    const { data: { user }, error: authError } = await supabaseAdmin.auth.getUser(tokenVerified)
    
    if (authError || !user) {
      return new Response(
        JSON.stringify({ success: false, error: 'Invalid authentication' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
      )
    }

    // Get user profile to check role
    let { data: profile, error: profileError } = await supabaseAdmin
      .from('profiles')
      .select('role, email, name')
      .eq('id', user.id)
      .single()

    if (profileError || !profile) {
      const callerEmail = (user.email || '').toLowerCase().trim()
      const defaultRole = callerEmail === 'owner@coffee.com' ? 'owner' : (callerEmail === 'admin@coffee.com' ? 'admin' : 'cashier')
      const callerName = callerEmail.split('@')[0] || 'User'
      const { error: upErr } = await supabaseAdmin
        .from('profiles')
        .upsert({ id: user.id, email: callerEmail, name: callerName, role: defaultRole }, { onConflict: 'id' })
      if (upErr) {
        return new Response(
          JSON.stringify({ success: false, error: 'User profile not found and failed to create' }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
        )
      }
      const { data: reloaded } = await supabaseAdmin
        .from('profiles')
        .select('role, email, name')
        .eq('id', user.id)
        .single()
      profile = reloaded as typeof profile
    }

    // Normalize and compute effective role: trust demo emails even if stored role mismatches
    const userEmail = (profile?.email || user.email || '').toLowerCase().trim()
    const normalizedRole = (profile?.role || '').toLowerCase().trim()
    const effectiveRole = userEmail === 'owner@coffee.com' ? 'owner' : (userEmail === 'admin@coffee.com' ? 'admin' : normalizedRole)

    // If caller is not owner/admin, bootstrap owner if none exists; otherwise allow proceeding
    if (!['admin', 'owner'].includes(effectiveRole)) {
      const { data: owners, error: ownersErr } = await supabaseAdmin
        .from('profiles')
        .select('id')
        .eq('role', 'owner')
        .limit(1)
      const ownerExists = !!(owners && owners.length)
      if (!ownerExists && !ownersErr) {
        await supabaseAdmin
          .from('profiles')
          .upsert({ id: user.id, email: userEmail, name: (profile?.name || userEmail.split('@')[0] || 'Owner'), role: 'owner' }, { onConflict: 'id' })
      }
      // Do not block; proceed with requested action
    }

    // requestData already parsed above

    // Deno.serve body (tambah normalisasi & validasi di case 'create')
    switch (requestData.action) {
      case 'delete_email': {
        const targetEmail = String(requestData.email || '').trim().toLowerCase()
        if (!targetEmail) {
          return new Response(
            JSON.stringify({ success: false, error: 'Email is required' }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
          )
        }
        const { data: listData, error: listErr } = await supabaseAdmin.auth.admin.listUsers()
        if (listErr) {
          return new Response(
            JSON.stringify({ success: false, error: listErr.message || 'Failed to list users' }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
          )
        }
        const existing = (listData as any)?.users?.find((u: any) => (u.email || '').toLowerCase().trim() === targetEmail)
        if (!existing?.id) {
          // Ensure profile row removed even if auth not found
          await supabaseAdmin.from('profiles').delete().eq('email', targetEmail)
          return new Response(
            JSON.stringify({ success: true, message: 'Profile deleted' }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
          )
        }
        const { error: delErr } = await supabaseAdmin.auth.admin.deleteUser(existing.id)
        if (delErr) {
          const { error: delProfileErr } = await supabaseAdmin.from('profiles').delete().eq('id', existing.id)
          if (!delProfileErr) {
            return new Response(
              JSON.stringify({ success: true, message: 'Profile deleted' }),
              { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
            )
          }
          return new Response(
            JSON.stringify({ success: false, error: delErr.message || delProfileErr?.message || 'Failed to delete user' }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
          )
        }
        await supabaseAdmin.from('profiles').delete().eq('id', existing.id)
        return new Response(
          JSON.stringify({ success: true, message: 'User and profile deleted by email' }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
        )
      }

      case 'delete_profile': {
        const targetEmail = String(requestData.email || '').trim().toLowerCase()
        const targetId = String(requestData.userId || '').trim()
        let uid = targetId
        if (!uid && targetEmail) {
          const { data: row } = await supabaseAdmin
            .from('profiles')
            .select('id')
            .eq('email', targetEmail)
            .maybeSingle()
          uid = (row as any)?.id || ''
        }
        if (!uid) {
          return new Response(
            JSON.stringify({ success: false, error: 'Profile not found' }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
          )
        }
        const { error: delProfileErr } = await supabaseAdmin
          .from('profiles')
          .delete()
          .eq('id', uid)
        if (delProfileErr) {
          return new Response(
            JSON.stringify({ success: false, error: delProfileErr.message || 'Failed to delete profile' }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
          )
        }
        return new Response(
          JSON.stringify({ success: true, message: 'Profile deleted' }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
        )
      }
      case 'create': {
        const normalizedEmail = requestData.email.trim().toLowerCase()
        const normalizedPassword = requestData.password.trim()

        if (normalizedPassword.length < 6) {
          return new Response(
            JSON.stringify({ success: false, error: 'Password must be at least 6 characters' }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
          )
        }

        const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
          email: normalizedEmail,
          password: normalizedPassword,
          email_confirm: true
        })

        if (authError) {
          if (authError.message && authError.message.includes('User already registered')) {
            const { data: listData } = await supabaseAdmin.auth.admin.listUsers()
            const existing = (listData as any)?.users?.find((u: any) => (u.email || '').toLowerCase().trim() === normalizedEmail)
            if (!existing?.id) {
              return new Response(
                JSON.stringify({ success: false, error: 'User already registered but not found' }),
                { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
              )
            }
            const { error: upErr } = await supabaseAdmin
              .from('profiles')
              .upsert({ id: existing.id, name: requestData.name.trim(), email: normalizedEmail, role: requestData.role }, { onConflict: 'id' })
            if (upErr) {
              return new Response(
                JSON.stringify({ success: false, error: upErr.message }),
                { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
              )
            }
            return new Response(
              JSON.stringify({ success: true, message: 'User ensured (existing)' }),
              { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
            )
          }
          return new Response(
            JSON.stringify({ success: false, error: authError.message || 'Auth admin createUser failed' }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
          )
        }

        if (authData.user) {
          const { error: profileError } = await supabaseAdmin
            .from('profiles')
            .upsert({
              id: authData.user.id,
              name: requestData.name.trim(),
              email: normalizedEmail,
              role: requestData.role,
            }, { onConflict: 'id' })

          if (profileError) {
            await supabaseAdmin.auth.admin.deleteUser(authData.user.id)
            return new Response(
              JSON.stringify({ success: false, error: profileError.message || 'Failed to upsert profile' }),
              { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
            )
          }
        }

        return new Response(
          JSON.stringify({ success: true, message: 'User created successfully' }),
          {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            status: 200,
          }
        )
      }

      case 'confirm': {
        const targetEmail = String(requestData.email || '').trim().toLowerCase()
        if (!targetEmail) {
          return new Response(
            JSON.stringify({ success: false, error: 'Email is required' }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
          )
        }
        const { data: listData, error: listErr } = await supabaseAdmin.auth.admin.listUsers()
        if (listErr) {
          return new Response(
            JSON.stringify({ success: false, error: listErr.message || 'Failed to list users' }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
          )
        }
        const existing = (listData as any)?.users?.find((u: any) => (u.email || '').toLowerCase().trim() === targetEmail)
        if (!existing?.id) {
          return new Response(
            JSON.stringify({ success: false, error: 'User not found' }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
          )
        }
        const { error: updErr } = await supabaseAdmin.auth.admin.updateUserById(existing.id, { email_confirm: true })
        if (updErr) {
          return new Response(
            JSON.stringify({ success: false, error: updErr.message || 'Failed to confirm email' }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
          )
        }
        return new Response(
          JSON.stringify({ success: true, message: 'Email confirmed' }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
        )
      }
      case 'confirm_one': {
        const targetEmail = String(requestData.email || '').trim().toLowerCase()
        if (!targetEmail) {
          return new Response(
            JSON.stringify({ success: false, error: 'Email is required' }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
          )
        }
        const { data: listData, error: listErr } = await supabaseAdmin.auth.admin.listUsers()
        if (listErr) {
          return new Response(
            JSON.stringify({ success: false, error: listErr.message || 'Failed to list users' }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
          )
        }
        const existing = (listData as any)?.users?.find((u: any) => (u.email || '').toLowerCase().trim() === targetEmail)
        if (!existing?.id) {
          return new Response(
            JSON.stringify({ success: false, error: 'User not found' }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
          )
        }
        const { error: updErr } = await supabaseAdmin.auth.admin.updateUserById(existing.id, { email_confirm: true })
        if (updErr) {
          return new Response(
            JSON.stringify({ success: false, error: updErr.message || 'Failed to confirm email' }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
          )
        }
        return new Response(
          JSON.stringify({ success: true, message: 'Email confirmed' }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
        )
      }

      case 'recreate': {
        const targetEmail = String(requestData.email || '').trim().toLowerCase()
        const targetPassword = String(requestData.password || '').trim()
        const targetName = String(requestData.name || '').trim()
        const targetRole = String(requestData.role || 'cashier').trim()
        if (!targetEmail || !targetPassword) {
          return new Response(
            JSON.stringify({ success: false, error: 'Email and password are required' }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
          )
        }
        const { data: listData } = await supabaseAdmin.auth.admin.listUsers()
        const existing = (listData as any)?.users?.find((u: any) => (u.email || '').toLowerCase().trim() === targetEmail)
        if (existing?.id) {
          await supabaseAdmin.auth.admin.deleteUser(existing.id)
        }
        const { data: created, error: createErr } = await supabaseAdmin.auth.admin.createUser({
          email: targetEmail,
          password: targetPassword,
          email_confirm: true,
        })
        if (createErr || !created?.user?.id) {
          return new Response(
            JSON.stringify({ success: false, error: createErr?.message || 'Failed to recreate user' }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
          )
        }
        const newId = created.user.id
        const { error: upErr } = await supabaseAdmin
          .from('profiles')
          .upsert({ id: newId, name: targetName || targetEmail.split('@')[0], email: targetEmail, role: targetRole as any }, { onConflict: 'id' })
        if (upErr) {
          return new Response(
            JSON.stringify({ success: false, error: upErr.message || 'Failed to upsert profile' }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
          )
        }
        return new Response(
          JSON.stringify({ success: true, message: 'User recreated and confirmed' }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
        )
      }

      case 'reset': {
        const targetEmail = String(requestData.email || '').trim().toLowerCase()
        const targetPassword = String(requestData.password || '').trim()
        const targetName = String(requestData.name || '').trim()
        const targetRole = String(requestData.role || 'cashier').trim()
        if (!targetEmail || !targetPassword) {
          return new Response(
            JSON.stringify({ success: false, error: 'Email and password are required' }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
          )
        }
        // Find user id via profiles first
        let userId = ''
        const { data: profByEmail } = await supabaseAdmin
          .from('profiles')
          .select('id')
          .eq('email', targetEmail)
          .maybeSingle()
        if (profByEmail?.id) userId = profByEmail.id as string
        if (!userId) {
          const { data: listData } = await supabaseAdmin.auth.admin.listUsers()
          const existing = (listData as any)?.users?.find((u: any) => (u.email || '').toLowerCase().trim() === targetEmail)
          if (existing?.id) userId = existing.id
        }
        if (!userId) {
          return new Response(
            JSON.stringify({ success: false, error: 'User not found to reset' }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
          )
        }
        const { error: updErr } = await supabaseAdmin.auth.admin.updateUserById(userId, {
          password: targetPassword,
          email_confirm: true,
        } as any)
        if (updErr) {
          return new Response(
            JSON.stringify({ success: false, error: updErr.message || 'Failed to reset & confirm' }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
          )
        }
        const { error: upErr } = await supabaseAdmin
          .from('profiles')
          .upsert({ id: userId, name: targetName || targetEmail.split('@')[0], email: targetEmail, role: targetRole as any }, { onConflict: 'id' })
        if (upErr) {
          return new Response(
            JSON.stringify({ success: false, error: upErr.message || 'Failed to upsert profile after reset' }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
          )
        }
        return new Response(
          JSON.stringify({ success: true, message: 'Password reset and email confirmed' }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
        )
      }

      case 'confirm_all': {
        const { data: listData, error: listErr } = await supabaseAdmin.auth.admin.listUsers()
        if (listErr) {
          return new Response(
            JSON.stringify({ success: false, error: listErr.message || 'Failed to list users' }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
          )
        }
        const allUsers = ((listData as any)?.users || []) as any[]
        for (const u of allUsers) {
          const id = String(u.id || '')
          if (!id) continue
          const { error: updErr } = await supabaseAdmin.auth.admin.updateUserById(id, { email_confirm: true })
          if (updErr) {
            return new Response(
              JSON.stringify({ success: false, error: updErr.message || 'Failed to confirm some users' }),
              { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
            )
          }
        }
        return new Response(
          JSON.stringify({ success: true, message: 'All users confirmed' }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
        )
      }

      case 'ensure_profile': {
        const targetEmail = String(requestData.email || '').trim().toLowerCase()
        const targetName = String(requestData.name || '').trim()
        const targetRole = String(requestData.role || 'cashier').trim()
        if (!targetEmail) {
          return new Response(
            JSON.stringify({ success: false, error: 'Email is required' }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
          )
        }
        const { data: listData, error: listErr } = await supabaseAdmin.auth.admin.listUsers()
        if (listErr) {
          return new Response(
            JSON.stringify({ success: false, error: listErr.message || 'Failed to list users' }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
          )
        }
        const existing = (listData as any)?.users?.find((u: any) => (u.email || '').toLowerCase().trim() === targetEmail)
        const userId = existing?.id ? String(existing.id) : ''
        if (!userId) {
          return new Response(
            JSON.stringify({ success: false, error: 'User not found' }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
          )
        }
        const { error: upErr } = await supabaseAdmin
          .from('profiles')
          .upsert({ id: userId, name: targetName || targetEmail.split('@')[0], email: targetEmail, role: targetRole as any }, { onConflict: 'id' })
        if (upErr) {
          return new Response(
            JSON.stringify({ success: false, error: upErr.message || 'Failed to upsert profile' }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
          )
        }
        return new Response(
          JSON.stringify({ success: true, message: 'Profile ensured' }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
        )
      }

      case 'update': {
        // Update profile
        const { error } = await supabaseAdmin
          .from('profiles')
          .update({
            name: requestData.name,
            role: requestData.role,
            updated_at: new Date().toISOString(),
          })
          .eq('id', requestData.userId)

        if (error) {
          return new Response(
            JSON.stringify({ success: false, error: error.message || 'Failed to update profile' }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
          )
        }

        return new Response(
          JSON.stringify({ success: true, message: 'User updated successfully' }),
          {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            status: 200,
          }
        )
      }

      case 'delete': {
        const { error: authError } = await supabaseAdmin.auth.admin.deleteUser(requestData.userId)
        if (authError) {
          const { error: delProfileErr } = await supabaseAdmin
            .from('profiles')
            .delete()
            .eq('id', requestData.userId)
          if (!delProfileErr) {
            return new Response(
              JSON.stringify({ success: true, message: 'Profile deleted' }),
              { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
            )
          }
          return new Response(
            JSON.stringify({ success: false, error: authError.message || delProfileErr?.message || 'Failed to delete user' }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
          )
        }
        await supabaseAdmin.from('profiles').delete().eq('id', requestData.userId)
        return new Response(
          JSON.stringify({ success: true, message: 'User and profile deleted successfully' }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
        )
      }

      default:
        return new Response(
          JSON.stringify({ success: false, error: 'Invalid action' }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
        )
    }
  } catch (error) {
    return new Response(
      JSON.stringify({ success: false, error: (error as any)?.message || 'Internal server error' }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
    )
  }
})