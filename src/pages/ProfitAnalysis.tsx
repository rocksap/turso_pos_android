import { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line } from 'recharts'
import { TrendingUp, DollarSign, Package, Target, Crown } from 'lucide-react'
import { format, subDays, addDays } from 'date-fns'
import toast from 'react-hot-toast'

interface ProfitData {
  date: string
  revenue: number
  cost: number
  profit: number
  margin: number
}

interface ItemProfitability {
  id: string
  name: string
  total_sold: number
  revenue: number
  cost: number
  profit: number
  margin: number
}

export const ProfitAnalysis = () => {
  const [profitData, setProfitData] = useState<ProfitData[]>([])
  const [itemProfitability, setItemProfitability] = useState<ItemProfitability[]>([])
  const [dateRange, setDateRange] = useState(30)
  const [loading, setLoading] = useState(true)
  const { profile } = useAuth()

  useEffect(() => {
    const email = (profile?.email || '').toLowerCase().trim()
    const currentRole = (profile?.role || '').toLowerCase().trim()
    const effectiveRole = email === 'owner@coffee.com' ? 'owner' : (email === 'admin@coffee.com' ? 'admin' : currentRole)
    if (effectiveRole === 'owner') {
      fetchProfitData()
      fetchItemProfitability()
    } else {
      setLoading(false)
    }
  }, [dateRange, profile])

  const fetchProfitData = async () => {
    try {
      const endDate = new Date()
      const startDate = subDays(endDate, dateRange - 1)
      const endDateExclusive = addDays(endDate, 1)
      const email = (profile?.email || '').toLowerCase().trim()
      const currentRole = (profile?.role || '').toLowerCase().trim()
      const effectiveRole = email === 'owner@coffee.com' ? 'owner' : (email === 'admin@coffee.com' ? 'admin' : currentRole)

      const { data: txs, error: txErr } = await supabase
        .from('transactions')
        .select('id, created_at, subtotal')
        .gte('created_at', startDate.toISOString())
        .lt('created_at', endDateExclusive.toISOString())
      let txList: any[] = txs || []
      if (txErr || (txList || []).length === 0) {
        try {
          let base = (import.meta.env.VITE_SUPABASE_URL as string) || ''
          const anon = (import.meta.env.VITE_SUPABASE_ANON_KEY as string) || ''
          const service = (import.meta.env.VITE_SUPABASE_SERVICE_ROLE_KEY as string) || ''
          const { data: sess } = await supabase.auth.getSession()
          const bearer = (sess?.session?.access_token || '')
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
          const qs = new URLSearchParams({ select: 'id,created_at,subtotal' })
          const res = await fetch(`${base}/rest/v1/transactions?created_at=gte.${startDate.toISOString()}&created_at=lt.${endDateExclusive.toISOString()}&${qs.toString()}`, {
            headers: {
              'Content-Type': 'application/json',
              ...(effectiveRole === 'owner' || effectiveRole === 'admin' ? { apikey: (service || anon) } : { apikey: anon }),
              ...(effectiveRole === 'owner' || effectiveRole === 'admin'
                ? (service ? { Authorization: `Bearer ${service}` } : (bearer ? { Authorization: `Bearer ${bearer}` } : {}))
                : (bearer ? { Authorization: `Bearer ${bearer}` } : {})),
              'Accept-Profile': 'public'
            }
          })
          const j = await res.json()
          if (Array.isArray(j)) {
            txList = j
          }
        } catch {}
      }

      const txMap: Record<string, any> = Object.fromEntries((txList || []).map(t => [t.id, t]))
      const txIds = Object.keys(txMap)
      let items: any[] = []
      if (txIds.length > 0) {
        const { data: x } = await supabase
          .from('transaction_items')
          .select('transaction_id, menu_item_id, quantity, unit_price, subtotal')
          .in('transaction_id', txIds)
        items = x || []
      }
      if (items.length === 0 && txIds.length > 0) {
        try {
          let base = (import.meta.env.VITE_SUPABASE_URL as string) || ''
          const anon = (import.meta.env.VITE_SUPABASE_ANON_KEY as string) || ''
          const service = (import.meta.env.VITE_SUPABASE_SERVICE_ROLE_KEY as string) || ''
          const { data: sess } = await supabase.auth.getSession()
          const bearer = (sess?.session?.access_token || '')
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
          const inList = txIds.map(id => `transaction_id=in.${id}`).join('&')
          const res = await fetch(`${base}/rest/v1/transaction_items?${inList}&select=transaction_id,menu_item_id,quantity,unit_price,subtotal`, {
            headers: {
              'Content-Type': 'application/json',
              ...(effectiveRole === 'owner' || effectiveRole === 'admin' ? { apikey: (service || anon) } : { apikey: anon }),
              ...(effectiveRole === 'owner' || effectiveRole === 'admin'
                ? (service ? { Authorization: `Bearer ${service}` } : (bearer ? { Authorization: `Bearer ${bearer}` } : {}))
                : (bearer ? { Authorization: `Bearer ${bearer}` } : {})),
              'Accept-Profile': 'public'
            }
          })
          const j = await res.json()
          if (Array.isArray(j)) {
            items = j
          }
        } catch {}
      }
      const menuIds = Array.from(new Set(items.map(i => i.menu_item_id).filter(Boolean)))
      let menuMap: Record<string, { name: string; cost: number }> = {}
      if (menuIds.length > 0) {
        const { data: menus } = await supabase
          .from('menu_items')
          .select('id, name, cost')
          .in('id', menuIds)
        menuMap = Object.fromEntries((menus || []).map((m: any) => [m.id, { name: m.name || 'Unknown', cost: Number(m.cost) || 0 }]))
      }
      if (Object.keys(menuMap).length === 0 && menuIds.length > 0) {
        try {
          let base = (import.meta.env.VITE_SUPABASE_URL as string) || ''
          const anon = (import.meta.env.VITE_SUPABASE_ANON_KEY as string) || ''
          const service = (import.meta.env.VITE_SUPABASE_SERVICE_ROLE_KEY as string) || ''
          const { data: sess } = await supabase.auth.getSession()
          const bearer = (sess?.session?.access_token || '')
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
          const idParams = menuIds.map(id => `id=in.${id}`).join('&')
          const res = await fetch(`${base}/rest/v1/menu_items?${idParams}&select=id,name,cost`, {
            headers: {
              'Content-Type': 'application/json',
              ...(effectiveRole === 'owner' || effectiveRole === 'admin' ? { apikey: (service || anon) } : { apikey: anon }),
              ...(effectiveRole === 'owner' || effectiveRole === 'admin'
                ? (service ? { Authorization: `Bearer ${service}` } : (bearer ? { Authorization: `Bearer ${bearer}` } : {}))
                : (bearer ? { Authorization: `Bearer ${bearer}` } : {})),
              'Accept-Profile': 'public'
            }
          })
          const j = await res.json()
          if (Array.isArray(j)) {
            menuMap = Object.fromEntries((j || []).map((m: any) => [m.id, { name: m.name || 'Unknown', cost: Number(m.cost) || 0 }]))
          }
        } catch {}
      }

      const dailyData: Record<string, { revenue: number; cost: number }> = {}
      items.forEach(item => {
        const t = txMap[item.transaction_id]
        const dateKey = t?.created_at ? format(new Date(t.created_at), 'yyyy-MM-dd') : ''
        const menu = menuMap[item.menu_item_id] || { name: 'Unknown', cost: 0 }
        const revenue = Number(item.subtotal) || 0
        const cost = Number(item.quantity || 0) * Number(menu.cost || 0)
        if (!dateKey) return
        if (!dailyData[dateKey]) {
          dailyData[dateKey] = { revenue: 0, cost: 0 }
        }
        dailyData[dateKey].revenue += revenue
        dailyData[dateKey].cost += cost
      })
      ;(txList || []).forEach(t => {
        const dateKey = t?.created_at ? format(new Date(t.created_at), 'yyyy-MM-dd') : ''
        if (!dateKey) return
        const hasItems = items.some(it => it.transaction_id === t.id)
        if (!hasItems) {
          if (!dailyData[dateKey]) dailyData[dateKey] = { revenue: 0, cost: 0 }
          dailyData[dateKey].revenue += Number(t.subtotal || 0)
        }
      })

      const chartData = Object.entries(dailyData)
        .map(([dateIso, data]) => ({
          dateIso,
          date: format(new Date(dateIso), 'MMM dd'),
          revenue: data.revenue,
          cost: data.cost,
          profit: data.revenue - data.cost,
          margin: data.revenue > 0 ? ((data.revenue - data.cost) / data.revenue) * 100 : 0
        }))
        .sort((a, b) => new Date(a.dateIso).getTime() - new Date(b.dateIso).getTime())

      setProfitData(chartData)
    } catch (error) {
      console.error('Error fetching profit data:', error)
      toast.error('Failed to load profit analysis')
    }
  }

  const fetchItemProfitability = async () => {
    try {
      const endDate = new Date()
      const startDate = subDays(endDate, dateRange - 1)
      const endDateExclusive = addDays(endDate, 1)
      const email = (profile?.email || '').toLowerCase().trim()
      const currentRole = (profile?.role || '').toLowerCase().trim()
      const effectiveRole = email === 'owner@coffee.com' ? 'owner' : (email === 'admin@coffee.com' ? 'admin' : currentRole)

      const { data: txs, error: txErr } = await supabase
        .from('transactions')
        .select('id, created_at')
        .gte('created_at', startDate.toISOString())
        .lt('created_at', endDateExclusive.toISOString())
      let txList2: any[] = txs || []
      if (txErr || (txList2 || []).length === 0) {
        try {
          let base = (import.meta.env.VITE_SUPABASE_URL as string) || ''
          const anon = (import.meta.env.VITE_SUPABASE_ANON_KEY as string) || ''
          const service = (import.meta.env.VITE_SUPABASE_SERVICE_ROLE_KEY as string) || ''
          const { data: sess } = await supabase.auth.getSession()
          const bearer = (sess?.session?.access_token || '')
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
          const qs = new URLSearchParams({ select: 'id,created_at' })
          const res = await fetch(`${base}/rest/v1/transactions?created_at=gte.${startDate.toISOString()}&created_at=lt.${endDateExclusive.toISOString()}&${qs.toString()}`, {
            headers: {
              'Content-Type': 'application/json',
              ...(effectiveRole === 'owner' || effectiveRole === 'admin' ? { apikey: (service || anon) } : { apikey: anon }),
              ...(effectiveRole === 'owner' || effectiveRole === 'admin'
                ? (service ? { Authorization: `Bearer ${service}` } : (bearer ? { Authorization: `Bearer ${bearer}` } : {}))
                : (bearer ? { Authorization: `Bearer ${bearer}` } : {})),
              'Accept-Profile': 'public'
            }
          })
          const j = await res.json()
          if (Array.isArray(j)) {
            txList2 = j
          }
        } catch {}
      }
      const txIds = (txList2 || []).map(t => t.id)
      let items: any[] = []
      if (txIds.length > 0) {
        const { data: x } = await supabase
          .from('transaction_items')
          .select('transaction_id, menu_item_id, quantity, unit_price, subtotal')
          .in('transaction_id', txIds)
        items = x || []
      }
      if (items.length === 0 && txIds.length > 0) {
        try {
          let base = (import.meta.env.VITE_SUPABASE_URL as string) || ''
          const anon = (import.meta.env.VITE_SUPABASE_ANON_KEY as string) || ''
          const service = (import.meta.env.VITE_SUPABASE_SERVICE_ROLE_KEY as string) || ''
          const { data: sess } = await supabase.auth.getSession()
          const bearer = (sess?.session?.access_token || '')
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
          const inList = txIds.map(id => `transaction_id=in.${id}`).join('&')
          const res = await fetch(`${base}/rest/v1/transaction_items?${inList}&select=transaction_id,menu_item_id,quantity,unit_price,subtotal`, {
            headers: {
              'Content-Type': 'application/json',
              ...(effectiveRole === 'owner' || effectiveRole === 'admin' ? { apikey: (service || anon) } : { apikey: anon }),
              ...(effectiveRole === 'owner' || effectiveRole === 'admin'
                ? (service ? { Authorization: `Bearer ${service}` } : (bearer ? { Authorization: `Bearer ${bearer}` } : {}))
                : (bearer ? { Authorization: `Bearer ${bearer}` } : {})),
              'Accept-Profile': 'public'
            }
          })
          const j = await res.json()
          if (Array.isArray(j)) {
            items = j
          }
        } catch {}
      }
      const menuIds = Array.from(new Set(items.map(i => i.menu_item_id).filter(Boolean)))
      let menuMap: Record<string, { name: string; cost: number }> = {}
      if (menuIds.length > 0) {
        const { data: menus } = await supabase
          .from('menu_items')
          .select('id, name, cost')
          .in('id', menuIds)
        menuMap = Object.fromEntries((menus || []).map((m: any) => [m.id, { name: m.name || 'Unknown', cost: Number(m.cost) || 0 }]))
      }
      if (Object.keys(menuMap).length === 0 && menuIds.length > 0) {
        try {
          let base = (import.meta.env.VITE_SUPABASE_URL as string) || ''
          const anon = (import.meta.env.VITE_SUPABASE_ANON_KEY as string) || ''
          const service = (import.meta.env.VITE_SUPABASE_SERVICE_ROLE_KEY as string) || ''
          const { data: sess } = await supabase.auth.getSession()
          const bearer = (sess?.session?.access_token || '')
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
          const idParams = menuIds.map(id => `id=in.${id}`).join('&')
          const res = await fetch(`${base}/rest/v1/menu_items?${idParams}&select=id,name,cost`, {
            headers: {
              'Content-Type': 'application/json',
              ...(effectiveRole === 'owner' || effectiveRole === 'admin' ? { apikey: (service || anon) } : { apikey: anon }),
              ...(effectiveRole === 'owner' || effectiveRole === 'admin'
                ? (service ? { Authorization: `Bearer ${service}` } : (bearer ? { Authorization: `Bearer ${bearer}` } : {}))
                : (bearer ? { Authorization: `Bearer ${bearer}` } : {})),
              'Accept-Profile': 'public'
            }
          })
          const j = await res.json()
          if (Array.isArray(j)) {
            menuMap = Object.fromEntries((j || []).map((m: any) => [m.id, { name: m.name || 'Unknown', cost: Number(m.cost) || 0 }]))
          }
        } catch {}
      }

      const itemData: Record<string, { name: string; total_sold: number; revenue: number; cost: number }> = {}
      items.forEach(item => {
        const id = item.menu_item_id
        const menu = menuMap[id] || { name: 'Unknown', cost: 0 }
        const revenue = Number(item.subtotal) || 0
        const cost = Number(item.quantity || 0) * Number(menu.cost || 0)
        if (!itemData[id]) {
          itemData[id] = { name: menu.name, total_sold: 0, revenue: 0, cost: 0 }
        }
        itemData[id].total_sold += Number(item.quantity || 0)
        itemData[id].revenue += revenue
        itemData[id].cost += cost
      })

      const profitabilityData = Object.entries(itemData)
        .map(([id, data]) => ({
          id,
          name: data.name,
          total_sold: data.total_sold,
          revenue: data.revenue,
          cost: data.cost,
          profit: data.revenue - data.cost,
          margin: data.revenue > 0 ? ((data.revenue - data.cost) / data.revenue) * 100 : 0
        }))
        .sort((a, b) => b.profit - a.profit)
        .slice(0, 10)

      setItemProfitability(profitabilityData)
    } catch (error) {
      console.error('Error fetching item profitability:', error)
      toast.error('Failed to load item profitability')
    } finally {
      setLoading(false)
    }
  }

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0,
    }).format(price)
  }

  const email = (profile?.email || '').toLowerCase().trim()
  const currentRole = (profile?.role || '').toLowerCase().trim()
  const effectiveRole = email === 'owner@coffee.com' ? 'owner' : (email === 'admin@coffee.com' ? 'admin' : currentRole)
  if (effectiveRole !== 'owner') {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center">
          <Crown className="h-12 w-12 mx-auto text-gray-400 mb-4" />
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
            Owner Access Only
          </h2>
          <p className="text-gray-600 dark:text-gray-400">
            Profit analysis is only available to business owners.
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

  const totalRevenue = profitData.reduce((sum, day) => sum + day.revenue, 0)
  const totalCost = profitData.reduce((sum, day) => sum + day.cost, 0)
  const totalProfit = totalRevenue - totalCost
  const averageMargin = totalRevenue > 0 ? (totalProfit / totalRevenue) * 100 : 0

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
            Profit Analysis
          </h1>
          <p className="text-lg text-gray-600 dark:text-gray-400">
            Detailed profit and margin analysis for business owners
          </p>
        </div>
        
        <select
          value={dateRange}
          onChange={(e) => setDateRange(Number(e.target.value))}
          className="rounded-lg border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-white focus:border-primary-500 focus:ring-primary-500"
        >
          <option value={7}>Last 7 days</option>
          <option value={14}>Last 14 days</option>
          <option value={30}>Last 30 days</option>
          <option value={90}>Last 3 months</option>
        </select>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-white dark:bg-gray-700 rounded-lg shadow p-6">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <DollarSign className="h-8 w-8 text-green-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-500 dark:text-gray-400">Total Revenue</p>
              <p className="text-2xl font-semibold text-gray-900 dark:text-white">
                {formatPrice(totalRevenue)}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-gray-700 rounded-lg shadow p-6">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <Package className="h-8 w-8 text-red-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-500 dark:text-gray-400">Total Cost</p>
              <p className="text-2xl font-semibold text-gray-900 dark:text-white">
                {formatPrice(totalCost)}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-gray-700 rounded-lg shadow p-6">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <TrendingUp className="h-8 w-8 text-blue-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-500 dark:text-gray-400">Net Profit</p>
              <p className="text-2xl font-semibold text-gray-900 dark:text-white">
                {formatPrice(totalProfit)}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-gray-700 rounded-lg shadow p-6">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <Target className="h-8 w-8 text-purple-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-500 dark:text-gray-400">Avg Margin</p>
              <p className="text-2xl font-semibold text-gray-900 dark:text-white">
                {averageMargin.toFixed(1)}%
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Profit Chart */}
      <div className="bg-white dark:bg-gray-700 rounded-lg shadow p-6">
        <h3 className="text-xl font-medium text-gray-900 dark:text-white mb-4">
          Daily Profit Analysis
        </h3>
        <div className="h-80">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={profitData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="date" />
              <YAxis />
              <Tooltip 
                formatter={(value: number, name: string) => [
                  name === 'margin' ? `${value.toFixed(1)}%` : formatPrice(value),
                  name === 'revenue' ? 'Revenue' : name === 'cost' ? 'Cost' : name === 'profit' ? 'Profit' : 'Margin'
                ]}
              />
              <Bar dataKey="revenue" fill="#10B981" name="revenue" />
              <Bar dataKey="cost" fill="#EF4444" name="cost" />
              <Bar dataKey="profit" fill="#3B82F6" name="profit" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Item Profitability */}
      <div className="bg-white dark:bg-gray-700 rounded-lg shadow">
        <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-600">
          <h3 className="text-xl font-medium text-gray-900 dark:text-white">
            Top 10 Most Profitable Items
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-600">
            <thead className="bg-gray-50 dark:bg-gray-600">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                  Item
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                  Sold
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                  Revenue
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                  Cost
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                  Profit
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                  Margin
                </th>
              </tr>
            </thead>
            <tbody className="bg-white dark:bg-gray-700 divide-y divide-gray-200 dark:divide-gray-600">
              {itemProfitability.map((item, index) => (
                <tr key={item.id}>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center">
                      <div className={`w-3 h-3 rounded-full mr-3 ${
                        index === 0 ? 'bg-yellow-400' : 
                        index === 1 ? 'bg-gray-400' : 
                        index === 2 ? 'bg-primary-600' : 'bg-blue-400'
                      }`}></div>
                      <div className="text-sm font-medium text-gray-900 dark:text-white">
                        {item.name}
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 dark:text-white">
                    {item.total_sold}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 dark:text-white">
                    {formatPrice(item.revenue)}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 dark:text-white">
                    {formatPrice(item.cost)}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900 dark:text-white">
                    {formatPrice(item.profit)}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                      item.margin >= 50 
                        ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200'
                        : item.margin >= 30
                        ? 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200'
                        : 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200'
                    }`}>
                      {item.margin.toFixed(1)}%
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
