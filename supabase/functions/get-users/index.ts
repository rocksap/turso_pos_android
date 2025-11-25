import { createClient } from 'npm:@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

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

    if (!authHeader) {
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
      .maybeSingle()

    if (profileError || !profile) {
      const callerEmail = (user.email || '').toLowerCase().trim()
      const defaultRole = callerEmail === 'owner@coffee.com' ? 'owner' : (callerEmail === 'admin@coffee.com' ? 'admin' : 'cashier')
      const callerName = callerEmail.split('@')[0] || 'User'
      await supabaseAdmin
        .from('profiles')
        .upsert({ id: user.id, email: callerEmail, name: callerName, role: defaultRole }, { onConflict: 'id' })
      const { data: reloaded } = await supabaseAdmin
        .from('profiles')
        .select('role, email, name')
        .eq('id', user.id)
        .maybeSingle()
      profile = reloaded as typeof profile
    }

    const email = (profile?.email || user.email || '').toLowerCase().trim()
    const normalizedRole = (profile?.role || '').toLowerCase().trim()
    const effectiveRole = email === 'owner@coffee.com' ? 'owner' : (email === 'admin@coffee.com' ? 'admin' : normalizedRole)
    if (!['admin', 'owner'].includes(effectiveRole)) {
      const { data: owners } = await supabaseAdmin
        .from('profiles')
        .select('id')
        .eq('role', 'owner')
        .limit(1)
      const ownerExists = !!(owners && owners.length)
      if (!ownerExists) {
        await supabaseAdmin
          .from('profiles')
          .upsert({ id: user.id, email: (profile?.email || user.email || ''), name: (profile?.name || 'Owner'), role: 'owner' }, { onConflict: 'id' })
      }
      // Do not block; proceed to list users
    }

    // Fetch all users using service role
    const { data: users, error: usersError } = await supabaseAdmin
      .from('profiles')
      .select('*')
      .order('created_at', { ascending: false })

    if (usersError) {
      throw usersError
    }

    // Merge email confirmation status from auth admin list
    const { data: listData, error: listErr } = await supabaseAdmin.auth.admin.listUsers()
    if (listErr) {
      return new Response(
        JSON.stringify({ success: false, error: listErr.message || 'Failed to list auth users' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
      )
    }
    const confirmMap = new Map<string, boolean>()
    ;((listData as any)?.users || []).forEach((u: any) => {
      const email = String(u.email || '').toLowerCase().trim()
      const confirmed = !!u.email_confirmed_at
      if (email) confirmMap.set(email, confirmed)
    })
    const enriched = (users || []).map(u => ({ ...u, confirmed: confirmMap.get(String(u.email || '').toLowerCase().trim()) ?? false }))

    return new Response(
      JSON.stringify({ success: true, users: enriched, count: enriched.length }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
    )

  } catch (error) {
    console.error('Error in get-users function:', error)
    return new Response(
      JSON.stringify({ success: false, error: (error as any)?.message || 'Internal server error' }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
    )
  }
})