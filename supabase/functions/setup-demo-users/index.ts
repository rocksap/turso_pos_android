import { createClient } from 'npm:@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

interface DemoUser {
  email: string
  password: string
  name: string
  role: 'admin' | 'cashier' | 'owner'
}

const demoUsers: DemoUser[] = [
  {
    email: 'admin@coffee.com',
    password: 'admin123',
    name: 'Admin User',
    role: 'admin'
  },
  {
    email: 'cashier@coffee.com',
    password: 'cashier123',
    name: 'Cashier User',
    role: 'cashier'
  },
  {
    email: 'owner@coffee.com',
    password: 'owner123',
    name: 'Owner User',
    role: 'owner'
  }
]

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const authHeader = req.headers.get('Authorization')
    const token = authHeader?.replace('Bearer ', '') || ''
    let supabaseUrl = Deno.env.get('SUPABASE_URL') ?? ''
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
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
      return new Response(JSON.stringify({ success: false, error: 'Missing server configuration' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      })
    }

    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey)

    const tokenVerified = authHeader?.replace('Bearer ', '') || ''
    const { data: { user }, error: authErr } = tokenVerified
      ? await supabaseAdmin.auth.getUser(tokenVerified)
      : { data: { user: null }, error: null } as any

    const { data: callerProfileRaw } = user ? await supabaseAdmin
      .from('profiles')
      .select('role, name, email')
      .eq('id', user.id)
      .maybeSingle() : { data: null }

    const callerEmail = (callerProfileRaw?.email || user.email || '').toLowerCase().trim()
    const currentRole = (callerProfileRaw?.role || '').toLowerCase().trim()
    const effectiveRole = callerEmail === 'owner@coffee.com' ? 'owner' : (callerEmail === 'admin@coffee.com' ? 'admin' : currentRole)
    if (user && effectiveRole !== 'owner') {
      const { data: owners } = await supabaseAdmin
        .from('profiles')
        .select('id')
        .eq('role', 'owner')
        .limit(1)
      const ownerExists = !!(owners && owners.length)
      if (!ownerExists) {
        await supabaseAdmin
          .from('profiles')
          .upsert({ id: user.id, email: callerEmail || (user.email ?? ''), name: (callerProfileRaw?.name || 'Owner'), role: 'owner' }, { onConflict: 'id' })
      }
      // Do not block; proceed with setup
    }

    // Reset operational data and profiles (preserving caller)
    if (user) {
      try { await supabaseAdmin.rpc('reset_data', { preserve_user: user.id }) } catch {}
    }

    // Delete all other auth users
    type AdminUser = { id: string; email?: string | null }
    type ListUsersData = { users?: AdminUser[] } | null
    const { data: listed } = await supabaseAdmin.auth.admin.listUsers()
    const listedUsers = (listed as ListUsersData)?.users
    if (listedUsers?.length && user?.id) {
      for (const u of listedUsers) {
        if (u.id !== user.id) {
          await supabaseAdmin.auth.admin.deleteUser(u.id)
        }
      }
    }

    // Ensure caller remains owner
    if (user) {
      await supabaseAdmin
        .from('profiles')
        .upsert({ id: user.id, name: (callerProfileRaw?.name || 'Owner'), email: callerEmail || (user.email ?? ''), role: 'owner' })
        .eq('id', user.id)
    }

    // Seed base data
    try { await supabaseAdmin.rpc('ensure_menu_category_labels') } catch {}

    // Create demo users
    const results: { email: string; status: string; message: string }[] = []
    for (const demo of demoUsers) {
      const { data: created, error: createErr } = await supabaseAdmin.auth.admin.createUser({
        email: demo.email,
        password: demo.password,
        email_confirm: true,
      })
      if (createErr && !createErr.message?.includes('User already registered')) {
        results.push({ email: demo.email, status: 'error', message: createErr.message })
        continue
      }
      type CreateUserData = { user?: AdminUser } | null
      let demoId = (created as CreateUserData)?.user?.id
      if (!demoId) {
        const { data: listData } = await supabaseAdmin.auth.admin.listUsers()
        const found = (listData as ListUsersData)?.users?.find((u: AdminUser) => u.email === demo.email)
        demoId = found?.id
      }
      if (demoId) {
        await supabaseAdmin.auth.admin.updateUserById(demoId, { password: demo.password, email_confirm: true })
        const { error: upErr } = await supabaseAdmin
          .from('profiles')
          .upsert({ id: demoId, name: demo.name, role: demo.role, email: demo.email })
        if (upErr) {
          results.push({ email: demo.email, status: 'error', message: upErr.message })
          continue
        }
        results.push({ email: demo.email, status: 'success', message: 'User ensured' })
      } else {
        results.push({ email: demo.email, status: 'error', message: 'User not found' })
      }
    }

    // Seed sample transactions using cashier user
    const { data: cashierList } = await supabaseAdmin.auth.admin.listUsers()
    const cashierAuth = (cashierList as ListUsersData)?.users?.find((u: AdminUser) => u.email === 'cashier@coffee.com')
    const cashierId = cashierAuth?.id || user.id

    const now = new Date()
    const trx = [
      { method: 'cash' as const, subtotal: 52000, tax_amount: Math.round(52000 * 0.10), total: 52000 + Math.round(52000 * 0.10) },
      { method: 'qris' as const, subtotal: 30000, tax_amount: Math.round(30000 * 0.10), total: 30000 + Math.round(30000 * 0.10) },
      { method: 'e_wallet' as const, subtotal: 65000, tax_amount: Math.round(65000 * 0.10), total: 65000 + Math.round(65000 * 0.10) },
    ]

    for (let i = 0; i < trx.length; i++) {
      const t = trx[i]
      const { data: trow, error: terr } = await supabaseAdmin
        .from('transactions')
        .insert({
          transaction_number: `TRX-${now.toISOString().slice(0,10).replace(/-/g,'')}-${String(i+1).padStart(4,'0')}`,
          subtotal: t.subtotal,
          tax_amount: t.tax_amount,
          total: t.total,
          payment_method: t.method,
          cashier_id: cashierId,
          created_at: now.toISOString(),
        })
        .select('id')
        .single()
      if (terr || !trow) continue

      const { data: items } = await supabaseAdmin
        .from('menu_items')
        .select('id, price')
        .limit(3)
      if (items && items.length) {
        for (const mi of items) {
          const qty = 1
          const unitPrice = Number(mi.price) || 20000
          await supabaseAdmin
            .from('transaction_items')
            .insert({
              transaction_id: trow.id,
              menu_item_id: mi.id,
              quantity: qty,
              unit_price: unitPrice,
              subtotal: qty * unitPrice,
            })
        }
      }
    }

    return new Response(JSON.stringify({ success: true, results }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 200,
    })
  } catch (error) {
    const message = (error instanceof Error) ? error.message : 'Internal server error'
    return new Response(JSON.stringify({ success: false, error: message }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 200,
    })
  }
})
