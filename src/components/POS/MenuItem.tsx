interface MenuItem {
  id: string
  name: string
  category: string
  price: number
  stock: number
  description?: string | null
  image_url?: string | null
  is_available: boolean
  tax_rate: number
}

interface MenuItemProps {
  item: MenuItem
  onAddToCart: (item: MenuItem) => void
}

export const MenuItem = ({ item, onAddToCart }: MenuItemProps) => {
  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0,
    }).format(price)
  }

  return (
    <div 
      className={`bg-white dark:bg-gray-700 rounded-lg shadow-sm border p-4 transition-all hover:shadow-md ${
        !item.is_available || item.stock <= 0 
          ? 'opacity-50 cursor-not-allowed' 
          : 'cursor-pointer hover:scale-105 active:scale-95'
      } touch-manipulation min-h-[120px] flex flex-col justify-between`}
      onClick={() => item.is_available && item.stock > 0 && onAddToCart(item)}
    >
      <div className="flex-1">
        <h3 className="font-semibold text-sm sm:text-base text-gray-900 dark:text-white mb-1 line-clamp-2">
          {item.name}
        </h3>
        
        {item.description && (
          <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-400 mb-2 line-clamp-2">
            {item.description}
          </p>
        )}
      </div>
      
      <div className="flex items-center justify-between mt-2">
        <span className="font-bold text-sm sm:text-base text-primary-600 dark:text-cream-400">
          {formatPrice(item.price)}
        </span>
        <span className={`text-xs px-2 py-1 rounded-full flex-shrink-0 ${
          item.stock > 10 
            ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200'
            : item.stock > 0
            ? 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200'
            : 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200'
        }`}>
          Stock: {item.stock}
        </span>
      </div>
      
      {(!item.is_available || item.stock <= 0) && (
        <div className="mt-2 text-center text-xs sm:text-sm font-medium text-red-600 dark:text-red-400">
          {!item.is_available ? 'Not Available' : 'Out of Stock'}
        </div>
      )}
    </div>
  )
}