import { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import { Clock, User, CreditCard, Printer } from 'lucide-react'
import { format, startOfDay, endOfDay } from 'date-fns'
import toast from 'react-hot-toast'
import { generateThermalReceipt, printThermalReceipt } from '../utils/thermalPrint'

interface Transaction {
  id: string
  transaction_number: string
  subtotal: number
  tax_amount: number
  total: number
  payment_method: 'cash' | 'qris' | 'e_wallet'
  customer_name: string | null
  created_at: string
  transaction_items: {
    id: string
    quantity: number
    unit_price: number
    subtotal: number
    menu_items: {
      name: string
    }
  }[]
}

export const History = () => {
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [loading, setLoading] = useState(true)
  const { profile } = useAuth()

  useEffect(() => {
    fetchTodayTransactions()
  }, [])

  const fetchTodayTransactions = async () => {
    try {
      const today = new Date()
      const startDate = startOfDay(today)
      const endDate = endOfDay(today)
      const { data: flatTxs, error: txErr } = await supabase
        .from('transactions')
        .select('*')
        .gte('created_at', startDate.toISOString())
        .lte('created_at', endDate.toISOString())
        .order('created_at', { ascending: false })

      let txs: any[] = flatTxs || []
      if (txErr) {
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
          const qs = new URLSearchParams({ select: '*' })
          const res = await fetch(`${base}/rest/v1/transactions?created_at=gte.${startDate.toISOString()}&created_at=lte.${endDate.toISOString()}&order=created_at.desc&${qs.toString()}`, {
            headers: {
              'Content-Type': 'application/json',
              ...(anon ? { apikey: anon } : {}),
              ...(service ? { Authorization: `Bearer ${service}` } : { Authorization: `Bearer ${anon}` }),
              'Accept-Profile': 'public'
            }
          })
          const j = await res.json()
          if (Array.isArray(j)) {
            txs = j
          }
        } catch {}
      }

      const ids = (txs || []).map((t: any) => t.id)
      let items: any[] = []
      try {
        if (ids.length > 0) {
          const { data: txItems } = await supabase
            .from('transaction_items')
            .select('id, transaction_id, menu_item_id, quantity, unit_price, subtotal')
            .in('transaction_id', ids)
          items = txItems || []
        }
      } catch {}
      if (items.length === 0 && ids.length > 0) {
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
          const inList = ids.map(id => `transaction_id=in.${id}`).join('&')
          const res = await fetch(`${base}/rest/v1/transaction_items?${inList}&select=id,transaction_id,menu_item_id,quantity,unit_price,subtotal`, {
            headers: {
              'Content-Type': 'application/json',
              ...(anon ? { apikey: anon } : {}),
              ...(service ? { Authorization: `Bearer ${service}` } : { Authorization: `Bearer ${anon}` }),
              'Accept-Profile': 'public'
            }
          })
          const j = await res.json()
          if (Array.isArray(j)) {
            items = j
          }
        } catch {}
      }

      let menuMap: Record<string, string> = {}
      try {
        const menuIds = Array.from(new Set(items.map(i => i.menu_item_id).filter(Boolean)))
        if (menuIds.length > 0) {
          const { data: menus } = await supabase
            .from('menu_items')
            .select('id, name')
            .in('id', menuIds)
          menuMap = Object.fromEntries((menus || []).map((m: any) => [m.id, m.name]))
        }
      } catch {}
      if (!menuMap || Object.keys(menuMap).length === 0) {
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
          const idsParam = items.map(i => i.menu_item_id).filter(Boolean).map(id => `id=in.${id}`).join('&')
          if (idsParam) {
            const res = await fetch(`${base}/rest/v1/menu_items?${idsParam}&select=id,name`, {
              headers: {
                'Content-Type': 'application/json',
                ...(anon ? { apikey: anon } : {}),
                ...(service ? { Authorization: `Bearer ${service}` } : { Authorization: `Bearer ${anon}` }),
                'Accept-Profile': 'public'
              }
            })
            const j = await res.json()
            if (Array.isArray(j)) {
              menuMap = Object.fromEntries((j || []).map((m: any) => [m.id, m.name || 'Item']))
            }
          }
        } catch {}
      }

      const grouped: Record<string, any[]> = {}
      items.forEach(it => {
        const arr = grouped[it.transaction_id] || []
        arr.push({
          id: it.id,
          quantity: it.quantity,
          unit_price: it.unit_price,
          subtotal: it.subtotal,
          menu_items: { name: menuMap[it.menu_item_id] || 'Item' }
        })
        grouped[it.transaction_id] = arr
      })
      const composed = (txs || []).map((t: any) => ({
        ...t,
        transaction_items: grouped[t.id] || []
      }))
      setTransactions(composed as any)
    } catch (error) {
      console.error('Error fetching transactions:', error)
      toast.error('Failed to load transaction history')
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

  const formatTime = (dateString: string) => {
    return format(new Date(dateString), 'HH:mm:ss')
  }

  const getPaymentMethodLabel = (method: string) => {
    const methods = {
      cash: 'Cash',
      qris: 'QRIS',
      e_wallet: 'Delivery'
    }
    return methods[method as keyof typeof methods] || method
  }

  const todayTotal = transactions.reduce((sum, transaction) => sum + transaction.total, 0)
  const todayCount = transactions.length

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-amber-600"></div>
      </div>
    )
  }

  const handlePrintTransaction = (transaction: Transaction) => {
    const items = transaction.transaction_items.map((ti) => ({
      id: ti.id,
      name: ti.menu_items.name,
      price: ti.unit_price,
      quantity: ti.quantity,
      subtotal: ti.subtotal,
    }))

    const receiptData = {
      items,
      subtotal: transaction.subtotal,
      tax: transaction.tax_amount,
      total: transaction.total,
      paymentMethod: transaction.payment_method,
      customerName: transaction.customer_name || undefined,
      transactionNumber: transaction.transaction_number,
      cashierName: undefined
    }

    const text = generateThermalReceipt(receiptData, '80mm')
    printThermalReceipt(text)
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
        Today's Sales History
      </h1>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-gray-700 rounded-lg shadow p-6">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <CreditCard className="h-8 w-8 text-green-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-500 dark:text-gray-400">Today's Sales</p>
              <p className="text-2xl font-semibold text-gray-900 dark:text-white">
                {formatPrice(todayTotal)}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-gray-700 rounded-lg shadow p-6">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <Clock className="h-8 w-8 text-blue-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-500 dark:text-gray-400">Transactions</p>
              <p className="text-2xl font-semibold text-gray-900 dark:text-white">
                {todayCount}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Transactions List */}
      <div className="bg-white dark:bg-gray-700 rounded-lg shadow">
        <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-600">
          <h3 className="text-xl font-medium text-gray-900 dark:text-white">
            Transaction History - {format(new Date(), 'EEEE, MMMM d, yyyy')}
          </h3>
        </div>

        {transactions.length === 0 ? (
          <div className="text-center text-gray-500 dark:text-gray-400 py-12">
            <Clock className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p>No transactions found for today</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-200 dark:divide-gray-600">
            {transactions.map((transaction) => (
              <div key={transaction.id} className="p-6">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center space-x-4 mb-2">
                      <h4 className="text-sm font-medium text-gray-900 dark:text-white">
                        {transaction.transaction_number}
                      </h4>
                      <span className="text-sm text-gray-500 dark:text-gray-400">
                        {formatTime(transaction.created_at)}
                      </span>
                      <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                        transaction.payment_method === 'cash'
                          ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200'
                          : transaction.payment_method === 'qris'
                          ? 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200'
                          : 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200'
                      }`}>
                        {getPaymentMethodLabel(transaction.payment_method)}
                      </span>
                    </div>

                    {transaction.customer_name && (
                      <div className="flex items-center text-sm text-gray-600 dark:text-gray-400 mb-2">
                        <User className="h-4 w-4 mr-1" />
                        {transaction.customer_name}
                      </div>
                    )}

                    <div className="space-y-1">
                      {transaction.transaction_items.map((item) => (
                        <div key={item.id} className="flex justify-between text-sm">
                          <span className="text-gray-600 dark:text-gray-400">
                            {item.quantity}x {item.menu_items.name}
                          </span>
                          <span className="text-gray-900 dark:text-white">
                            {formatPrice(item.subtotal)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="text-right ml-4">
                    <div className="text-lg font-semibold text-gray-900 dark:text-white">
                      {formatPrice(transaction.total)}
                    </div>
                    <div className="text-sm text-gray-500 dark:text-gray-400">
                      Tax: {formatPrice(transaction.tax_amount)}
                    </div>
                  </div>
                </div>
                <button
                  onClick={() => handlePrintTransaction(transaction)}
                  className="flex items-center px-3 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white shadow"
                  title="Print Receipt"
                >
                  <Printer className="h-4 w-4 mr-2" />
                  Print
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
