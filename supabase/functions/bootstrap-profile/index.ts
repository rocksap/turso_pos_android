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
    let supabaseUrl = (Deno as any).env.get('PROJECT_URL') || (Deno as any).env.get('SUPABASE_URL')
    const supabaseServiceKey = (Deno as any).env.get('SERVICE_ROLE_KEY') || (Deno as any).env.get('SUPABASE_SERVICE_ROLE_KEY')

    if (!supabaseServiceKey) {
      return new Response(
        JSON.stringify({ success: false, error: 'Server configuration error: Missing environment variables' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
      )
    }

    const authHeader = req.headers.get('Authorization')
    let token = ''
    if (authHeader) token = authHeader.replace('Bearer ', '')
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
    if (!supabaseUrl) {
      return new Response(
        JSON.stringify({ success: false, error: 'Missing project URL' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
      )
    }

    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey)

    if (!authHeader) {
      return new Response(JSON.stringify({ success: false, error: 'Authorization header required' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      })
    }
    token = authHeader.replace('Bearer ', '')
    const { data: { user }, error: authError } = await supabaseAdmin.auth.getUser(token)
    if (authError || !user) {
      return new Response(JSON.stringify({ success: false, error: 'Invalid authentication' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      })
    }

    const { data: profile } = await supabaseAdmin
      .from('profiles')
      .select('id, role, email, name')
      .eq('id', user.id)
      .maybeSingle()

    const name = (user.email?.split('@')[0] || profile?.name || 'User')
    const email = user.email || profile?.email || ''
    const defaultRole = email === 'owner@coffee.com' ? 'owner' : (email === 'admin@coffee.com' ? 'admin' : 'cashier')

    if (!profile) {
      const { error: upsertError } = await supabaseAdmin
        .from('profiles')
        .upsert({ id: user.id, name, email, role: defaultRole }, { onConflict: 'id' })
      if (upsertError) {
        return new Response(JSON.stringify({ success: false, error: upsertError.message }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          status: 200,
        })
      }
    } else {
      const currentRole = (profile.role || '').toString().toLowerCase().trim()
      if (currentRole !== defaultRole && (email === 'owner@coffee.com' || email === 'admin@coffee.com')) {
        const { error: updateErr } = await supabaseAdmin
          .from('profiles')
          .update({ role: defaultRole, name, email })
          .eq('id', user.id)
        if (updateErr) {
          return new Response(JSON.stringify({ success: false, error: updateErr.message }), {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            status: 200,
          })
        }
      }
    }

    return new Response(JSON.stringify({ success: true }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 200,
    })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Internal server error'
    return new Response(JSON.stringify({ success: false, error: message }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 200,
    })
  }
})