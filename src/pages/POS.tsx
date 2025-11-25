import { useState, useEffect } from 'react'
import { ShoppingCart, ArrowLeft } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import { MenuCategory } from '../components/POS/MenuCategory'
import { MenuItem } from '../components/POS/MenuItem'
import { Cart } from '../components/POS/Cart'
import { CheckoutModal } from '../components/POS/CheckoutModal'
import { generateThermalReceipt, printThermalReceipt } from '../utils/thermalPrint'
import toast from 'react-hot-toast'
import { useNavigate } from 'react-router-dom'

interface MenuItemType {
  id: string
  name: string
  category: 'coffee' | 'non_coffee' | 'food' | 'add_ons'
  price: number
  stock: number
  description?: string | null
  image_url?: string | null
  is_available: boolean
  tax_rate: number
}

interface CartItem {
  id: string
  name: string
  price: number
  quantity: number
  subtotal: number
  tax_rate: number
  discount_percent?: number
}

export const POS = () => {
  const [menuItems, setMenuItems] = useState<MenuItemType[]>([])
  const [activeCategory, setActiveCategory] = useState('coffee')
  const [cartItems, setCartItems] = useState<CartItem[]>([])
  const [showCheckout, setShowCheckout] = useState(false)
  const [loading, setLoading] = useState(true)
  const [showCart, setShowCart] = useState(false) // For mobile cart toggle
  const { profile } = useAuth()
  const navigate = useNavigate()

  useEffect(() => {
    fetchMenuItems()
  }, [])

  const fetchMenuItems = async () => {
    try {
      const { data, error } = await supabase
        .from('menu_items')
        .select('*')
        .eq('is_available', true)
        .order('name')

      if (error) throw error
      if ((data || []).length > 0) {
        setMenuItems(data || [])
      } else {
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
          const params = new URLSearchParams({ select: '*', is_available: 'eq.true' }).toString()
          const res = await fetch(`${base}/rest/v1/menu_items?${params}`, {
            headers: {
              'Content-Type': 'application/json',
              ...(anon ? { apikey: anon } : {}),
              ...(service ? { Authorization: `Bearer ${service}` } : { Authorization: `Bearer ${anon}` }),
              'Accept-Profile': 'public'
            }
          })
          const json = await res.json()
          if (Array.isArray(json)) {
            const sorted = [...json].sort((a: any, b: any) => String(a.name || '').localeCompare(String(b.name || '')))
            setMenuItems(sorted as any)
          }
        } catch {}
      }
    } catch (error) {
      console.error('Error fetching menu items:', error)
      toast.error('Failed to load menu items')
    } finally {
      setLoading(false)
    }
  }

  const addToCart = (item: MenuItemType) => {
    setCartItems(prev => {
      const existingItem = prev.find(cartItem => cartItem.id === item.id)
      if (existingItem) {
        return prev.map(cartItem =>
          cartItem.id === item.id
            ? {
                ...cartItem,
                quantity: cartItem.quantity + 1,
                subtotal: (cartItem.quantity + 1) * cartItem.price * (1 - (cartItem.discount_percent || 0) / 100)
              }
            : cartItem
        )
      } else {
        return [...prev, {
          id: item.id,
          name: item.name,
          price: item.price,
          quantity: 1,
          subtotal: item.price * (1 - 0),
          tax_rate: item.tax_rate,
          discount_percent: 0
        }]
      }
    })
    
    // Show cart on mobile when item is added
    if (window.innerWidth < 1024) {
      setShowCart(true)
    }
    
    toast.success(`${item.name} added to cart`)
  }

  const updateQuantity = (id: string, quantity: number) => {
    if (quantity <= 0) {
      removeFromCart(id)
      return
    }
    setCartItems(prev =>
      prev.map(item =>
        item.id === id
          ? {
              ...item,
              quantity,
              subtotal: quantity * item.price * (1 - (item.discount_percent || 0) / 100)
            }
          : item
      )
    )
  }

  const updateDiscount = (id: string, discountPercent: number) => {
    const clamped = Math.max(0, Math.min(100, Number.isNaN(discountPercent) ? 0 : discountPercent))
    setCartItems(prev =>
      prev.map(item =>
        item.id === id
          ? {
              ...item,
              discount_percent: clamped,
              subtotal: item.price * item.quantity * (clamped ? (1 - clamped / 100) : 1)
            }
          : item
      )
    )
  }

  const removeFromCart = (id: string) => {
    setCartItems(prev => prev.filter(item => item.id !== id))
  }

  const clearCart = () => {
    setCartItems([])
  }

  const handleCheckout = async (paymentMethod: string, taxRatePercent: number, customerName?: string) => {
    if (cartItems.length === 0) return
    if (!profile?.id) {
      toast.error('Please login before processing transaction')
      return
    }

    try {
      const subtotal = cartItems.reduce((sum, item) => sum + item.subtotal, 0)
      const safeSubtotal = Number.isFinite(subtotal) ? subtotal : 0
      const rate = Number.isFinite(taxRatePercent) ? Math.max(0, taxRatePercent) : 10
      const taxRateDecimal = rate / 100
      const taxRaw = safeSubtotal * taxRateDecimal
      const taxRounded = Math.round(taxRaw * 100) / 100
      const safeTax = Number.isFinite(taxRounded) ? taxRounded : 0
      const total = safeSubtotal + safeTax

      const now = new Date()
      const pad = (n: number) => n.toString().padStart(2, '0')
      const trxNumber =
        `TRX-${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}` +
        `${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}-${Math.floor(Math.random() * 1000)}`

      const { data: transaction, error: transactionError } = await supabase
        .from('transactions')
        .insert({
          transaction_number: trxNumber,
          subtotal: safeSubtotal,
          tax_amount: safeTax,
          total,
          payment_method: paymentMethod as 'cash' | 'qris' | 'e_wallet',
          cashier_id: profile.id,
          customer_name: customerName || null
        })
        .select()
        .single()

      if (transactionError) throw transactionError

      const transactionItems = cartItems.map(item => ({
        transaction_id: transaction.id,
        menu_item_id: item.id,
        quantity: item.quantity,
        unit_price: item.price,
        subtotal: item.subtotal,
        notes: item.discount_percent && item.discount_percent > 0 ? `discount ${item.discount_percent}%` : null
      }))

      const { error: itemsError } = await supabase
        .from('transaction_items')
        .insert(transactionItems)

      if (itemsError) throw itemsError

      // Success toast and prepare receipt
      toast.success('Transaction completed successfully!')
      const receiptData = {
        items: cartItems,
        subtotal: safeSubtotal,
        tax: safeTax,
        total,
        paymentMethod,
        customerName,
        transactionNumber: transaction.transaction_number,
        cashierName: profile?.name ?? undefined
      }

      // Close modal and clear cart immediately
      clearCart()
      setShowCheckout(false)
      setShowCart(false)

      // Kick off inventory updates in background (non-blocking)
      Promise.allSettled(
        cartItems.map(item => {
          const current = menuItems.find(mi => mi.id === item.id)
          return supabase
            .from('menu_items')
            .update({ stock: Math.max(0, (current?.stock || 0) - item.quantity) })
            .eq('id', item.id)
        })
      ).catch(() => {})

      // Do not call fetchMenuItems() here to avoid blocking; redirect immediately
      navigate('/history')

      return receiptData
    } catch (error: any) {
      console.error('Error processing transaction:', error)
      toast.error(error?.message ?? 'Failed to process transaction')
    }
  }

  const handlePrintReceipt = (receiptData: any) => {
    const receiptText = generateThermalReceipt(receiptData, '58mm')
    printThermalReceipt(receiptText, '58mm')
  }

  const handleTestPrint = (size: '58mm' | '80mm' = '58mm') => {
    const sample = {
      items: [
        { id: 'sample-1', name: 'Americano', price: 25000, quantity: 1, subtotal: 25000, tax_rate: 0.1 },
        { id: 'sample-2', name: 'Latte', price: 35000, quantity: 1, subtotal: 35000, tax_rate: 0.1 },
      ],
      subtotal: 60000,
      tax: 6000,
      total: 66000,
      paymentMethod: 'qris',
      customerName: 'Test Customer',
      transactionNumber: 'TEST-PRINT-POS',
      cashierName: profile?.name || 'Cashier'
    }
    const txt = generateThermalReceipt(sample as any, size)
    printThermalReceipt(txt, size)
  }

  const filteredItems = menuItems.filter(item => item.category === activeCategory)

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-amber-600"></div>
      </div>
    )
  }

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Header with cart toggle for mobile */}
      <div className="flex items-center justify-between mb-4 lg:mb-6 flex-shrink-0">
        <h1 className="text-xl sm:text-2xl lg:text-3xl font-bold text-gray-900 dark:text-white">
          Point of Sale
        </h1>
        <div className="flex items-center space-x-2">
          <button
            onClick={() => handleTestPrint('58mm')}
            className="hidden lg:inline-flex bg-primary-600 hover:bg-primary-700 text-white px-4 py-3 rounded-lg touch-manipulation min-h-[44px] shadow-lg transition-colors"
          >
            Test Print 58mm
          </button>
          <button
            onClick={() => handleTestPrint('80mm')}
            className="hidden lg:inline-flex bg-amber-600 hover:bg-amber-700 text-white px-4 py-3 rounded-lg touch-manipulation min-h-[44px] shadow-lg transition-colors"
          >
            Test Print 80mm
          </button>
          <button
            onClick={() => setShowCart(!showCart)}
            className="lg:hidden bg-primary-600 hover:bg-primary-700 text-white px-4 py-3 rounded-lg flex items-center space-x-2 touch-manipulation min-h-[44px] shadow-lg transition-colors"
          >
            <ShoppingCart className="h-5 w-5" />
            <span>Cart ({cartItems.length})</span>
          </button>
        </div>
      </div>

      <div className="flex flex-col lg:flex-row flex-1 space-y-4 lg:space-y-0 lg:space-x-6 min-h-0">
        {/* Menu Section */}
        <div className={`flex-1 min-h-0 ${showCart ? 'hidden lg:block' : 'block'}`}>
          <MenuCategory 
            activeCategory={activeCategory}
            onCategoryChange={setActiveCategory}
          />

          <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4 responsive-grid">
            {filteredItems.map((item) => (
              <MenuItem
                key={item.id}
                item={item}
                onAddToCart={(item) => addToCart(item as MenuItemType)}
              />
            ))}
          </div>

          {filteredItems.length === 0 && (
            <div className="text-center text-gray-500 dark:text-gray-400 py-8 sm:py-12">
              No items available in this category
            </div>
          )}
        </div>

        {/* Cart Section */}
        <div className={`w-full lg:w-80 flex-shrink-0 min-h-0 ${
          showCart ? 'block' : 'hidden lg:block'
        }`}>
          <div className="lg:hidden mb-4 flex-shrink-0">
            <button
              onClick={() => setShowCart(false)}
              className="flex items-center text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white touch-manipulation py-2"
            >
              <ArrowLeft className="h-5 w-5 mr-2" />
              Back to Menu
            </button>
          </div>
          
          <Cart
            items={cartItems}
            onUpdateQuantity={updateQuantity}
            onRemoveItem={removeFromCart}
            onCheckout={() => setShowCheckout(true)}
            onClear={clearCart}
          />
        </div>
      </div>

      {/* Checkout Modal */}
      <CheckoutModal
        isOpen={showCheckout}
        onClose={() => setShowCheckout(false)}
        items={cartItems}
        onConfirm={handleCheckout}
        onPrintReceipt={handlePrintReceipt}
        onUpdateDiscount={updateDiscount}
      />
    </div>
  )
}
