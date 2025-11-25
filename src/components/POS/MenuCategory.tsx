import { Coffee, Droplets, Sandwich, Plus } from 'lucide-react'

interface MenuCategoryProps {
  activeCategory: string
  onCategoryChange: (category: string) => void
}

const categories = [
  { id: 'coffee', name: 'Coffee', icon: Coffee },
  { id: 'non_coffee', name: 'Non-Coffee', icon: Droplets },
  { id: 'food', name: 'Food', icon: Sandwich },
  { id: 'add_ons', name: 'Add-ons', icon: Plus },
]

export const MenuCategory = ({ activeCategory, onCategoryChange }: MenuCategoryProps) => {
  return (
    <div className="flex space-x-2 mb-4 sm:mb-6 overflow-x-auto pb-2 -mx-1 px-1">
      {categories.map((category) => (
        <button
          key={category.id}
          onClick={() => onCategoryChange(category.id)}
          className={`flex items-center px-3 sm:px-4 py-2 sm:py-3 rounded-lg font-medium whitespace-nowrap transition-colors touch-manipulation min-h-[44px] ${
            activeCategory === category.id
              ? 'bg-gradient-to-r from-primary-600 to-vermilion-500 text-white shadow-lg'
              : 'bg-white dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-600'
          }`}
        >
          <category.icon className="h-4 w-4 mr-2 flex-shrink-0" />
          <span className="text-sm sm:text-base">{category.name}</span>
        </button>
      ))}
    </div>
  )
}