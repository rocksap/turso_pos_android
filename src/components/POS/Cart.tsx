import { Minus, Plus, Trash2, CreditCard } from 'lucide-react'

interface CartItem {
  id: string
  name: string
  price: number
  quantity: number
  subtotal: number
  tax_rate: number
}

interface CartProps {
  items: CartItem[]
  onUpdateQuantity: (id: string, quantity: number) => void
  onRemoveItem: (id: string) => void
  onCheckout: () => void
  onClear: () => void
}

export const Cart = ({ items, onUpdateQuantity, onRemoveItem, onCheckout, onClear }: CartProps) => {
  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0,
    }).format(price)
  }

  const subtotal = items.reduce((sum, item) => sum + item.subtotal, 0)
  
  // Calculate weighted average tax rate based on items
  const totalTaxAmount = items.reduce((sum, item) => {
    const itemTaxRate = item.tax_rate || 0.10
    return sum + (item.subtotal * itemTaxRate)
  }, 0)
  
  const tax = Math.round(totalTaxAmount * 100) / 100 // Ensure proper decimal formatting
  const total = subtotal + tax

  if (items.length === 0) {
    return (
      <div className="bg-white dark:bg-gray-700 rounded-lg shadow p-4 sm:p-6 h-full flex flex-col">
        <h2 className="text-base sm:text-lg font-semibold text-gray-900 dark:text-white mb-4">
          Cart
        </h2>
        <div className="text-center text-gray-500 dark:text-gray-400 py-8 flex-1 flex flex-col items-center justify-center">
          <CreditCard className="h-12 w-12 mx-auto mb-2 opacity-50" />
          <p>Your cart is empty</p>
        </div>
      </div>
    )
  }

  return (
    <div className="bg-white dark:bg-gray-700 rounded-lg shadow p-3 sm:p-4 h-full flex flex-col">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-base sm:text-lg font-semibold text-gray-900 dark:text-white">
          Cart ({items.length} items)
        </h2>
        <button
          onClick={onClear}
          className="text-xs sm:text-sm text-red-600 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300 touch-manipulation py-1"
        >
          Clear All
        </button>
      </div>

      <div className="space-y-2 sm:space-y-3 mb-4 flex-1 overflow-y-auto min-h-0">
        {items.map((item) => (
          <div key={item.id} className="flex items-start space-x-2 bg-gray-50 dark:bg-gray-600 rounded-lg p-3">
            <div className="flex-1 min-w-0">
              <h3 className="text-sm sm:text-base font-medium text-gray-900 dark:text-white truncate">
                {item.name}
              </h3>
              <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-400">
                {formatPrice(item.price)} each
              </p>
            </div>
            
            <div className="flex items-center space-x-1 flex-shrink-0">
              <button
                onClick={() => onUpdateQuantity(item.id, item.quantity - 1)}
                className="p-2 rounded bg-gray-200 hover:bg-gray-300 dark:bg-gray-500 dark:hover:bg-gray-400 touch-manipulation min-w-[36px] min-h-[36px] flex items-center justify-center"
              >
                <Minus className="h-3 w-3 sm:h-4 sm:w-4" />
              </button>
              
              <span className="text-sm sm:text-base font-medium w-6 sm:w-8 text-center text-gray-900 dark:text-white">
                {item.quantity}
              </span>
              
              <button
                onClick={() => onUpdateQuantity(item.id, item.quantity + 1)}
                className="p-2 rounded bg-gray-200 hover:bg-gray-300 dark:bg-gray-500 dark:hover:bg-gray-400 touch-manipulation min-w-[36px] min-h-[36px] flex items-center justify-center"
              >
                <Plus className="h-3 w-3 sm:h-4 sm:w-4" />
              </button>
            </div>
            
            <div className="text-right flex-shrink-0 min-w-0">
              <p className="text-sm sm:text-base font-semibold text-gray-900 dark:text-white">
                {formatPrice(item.subtotal)}
              </p>
              <button
                onClick={() => onRemoveItem(item.id)}
                className="text-red-600 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300 mt-1 touch-manipulation p-1"
              >
                <Trash2 className="h-3 w-3 sm:h-4 sm:w-4" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Summary */}
      <div className="border-t border-gray-200 dark:border-gray-600 pt-4 space-y-2">
        <div className="flex justify-between text-sm sm:text-base">
          <span className="text-gray-600 dark:text-gray-400">Subtotal:</span>
          <span className="font-medium text-gray-900 dark:text-white">{formatPrice(subtotal)}</span>
        </div>
        <div className="flex justify-between text-sm sm:text-base">
          <span className="text-gray-600 dark:text-gray-400">Tax:</span>
          <span className="font-medium text-gray-900 dark:text-white">{formatPrice(tax)}</span>
        </div>
        <div className="flex justify-between text-base sm:text-lg font-bold border-t border-gray-200 dark:border-gray-600 pt-2">
          <span className="text-gray-900 dark:text-white">Total:</span>
          <span className="text-primary-600 dark:text-cream-400">{formatPrice(total)}</span>
        </div>
      </div>

      {/* Checkout Button */}
      <button
        onClick={onCheckout}
        className="w-full mt-4 bg-gradient-to-r from-primary-600 to-vermilion-500 hover:from-primary-700 hover:to-vermilion-600 text-white font-medium py-4 px-4 rounded-lg transition-all shadow-lg touch-manipulation min-h-[48px] text-base sm:text-lg"
      >
        Checkout
      </button>
    </div>
  )
}