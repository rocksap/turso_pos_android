import { Fragment, useState } from 'react'
import { Dialog, Transition } from '@headlessui/react'
import { X, CreditCard, Smartphone, Wallet, Printer } from 'lucide-react'

interface CartItem {
  id: string
  name: string
  price: number
  quantity: number
  subtotal: number
  tax_rate?: number
  discount_percent?: number
}

interface CheckoutModalProps {
  isOpen: boolean
  onClose: () => void
  items: CartItem[]
  onConfirm: (paymentMethod: string, taxRatePercent: number, customerName?: string) => Promise<any>
  onPrintReceipt?: (receiptData: any, targetWindow?: Window | null) => void
  onUpdateDiscount?: (id: string, discountPercent: number) => void
}

const paymentMethods = [
  { id: 'cash', name: 'Cash', icon: CreditCard },
  { id: 'qris', name: 'QRIS', icon: Smartphone },
  { id: 'e_wallet', name: 'Delivery', icon: Wallet },
]

export const CheckoutModal = ({ isOpen, onClose, items, onConfirm, onPrintReceipt, onUpdateDiscount }: CheckoutModalProps) => {
  const [selectedPayment, setSelectedPayment] = useState('cash')
  const [customerName, setCustomerName] = useState('')
  const [loading, setLoading] = useState(false)
  const [taxRatePercent, setTaxRatePercent] = useState<number>(10)
  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0,
    }).format(price)
  }

  const subtotal = items.reduce((sum, item) => sum + item.subtotal, 0)
  const taxRateDecimal = Math.max(0, taxRatePercent) / 100
  const tax = subtotal * taxRateDecimal
  const total = subtotal + tax

  const handleConfirm = async () => {
    setLoading(true)
    try {
      const confirmedRate = Number.isFinite(taxRatePercent) ? taxRatePercent : 10
      const receiptData = await onConfirm(selectedPayment, confirmedRate, customerName || undefined)
      setCustomerName('')
      setSelectedPayment('cash')
      if (onPrintReceipt && receiptData) {
        onPrintReceipt(receiptData)
      }
    } catch (error) {
      // Error handled in parent
    } finally {
      setLoading(false)
    }
  }

  return (
    <Transition appear show={isOpen} as={Fragment}>
      <Dialog as="div" className="relative z-10" onClose={onClose}>
        <Transition.Child
          as={Fragment}
          enter="ease-out duration-300"
          enterFrom="opacity-0"
          enterTo="opacity-100"
          leave="ease-in duration-200"
          leaveFrom="opacity-100"
          leaveTo="opacity-0"
        >
          <div className="fixed inset-0 bg-black bg-opacity-25" />
        </Transition.Child>

        <div className="fixed inset-0 overflow-y-auto">
          <div className="flex min-h-full items-center justify-center p-4 text-center">
            <Transition.Child
              as={Fragment}
              enter="ease-out duration-300"
              enterFrom="opacity-0 scale-95"
              enterTo="opacity-100 scale-100"
              leave="ease-in duration-200"
              leaveFrom="opacity-100 scale-100"
              leaveTo="opacity-0 scale-95"
            >
              <Dialog.Panel className="w-full max-w-md mx-4 transform overflow-hidden rounded-2xl bg-white dark:bg-gray-700 p-4 sm:p-6 text-left align-middle shadow-xl transition-all modal-content">
                <div className="flex items-center justify-between mb-4">
                  <Dialog.Title as="h3" className="text-base sm:text-lg font-medium text-gray-900 dark:text-white">
                    Checkout
                  </Dialog.Title>
                  <button
                    onClick={onClose}
                    className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 p-2 touch-manipulation"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <div className="space-y-4">
                  {/* Order Summary */}
                  <div className="bg-gray-50 dark:bg-gray-600 rounded-lg p-3 sm:p-4">
                    <h4 className="text-base sm:text-lg font-medium text-gray-900 dark:text-white mb-2">
                      Order Summary
                    </h4>
                    <div className="space-y-1 text-sm sm:text-base">
                      {items.map((item) => (
                        <div key={item.id} className="space-y-1">
                          <div className="flex justify-between">
                            <span className="text-gray-600 dark:text-gray-400">
                              {item.name} x{item.quantity}
                            </span>
                            <span className="text-gray-900 dark:text-white">
                              {formatPrice(item.subtotal)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between">
                            <label className="text-xs sm:text-sm text-gray-600 dark:text-gray-400">
                              Discount (%)
                            </label>
                            <input
                              type="number"
                              min={0}
                              max={100}
                              step={1}
                              value={item.discount_percent ?? 0}
                              onChange={(e) => onUpdateDiscount && onUpdateDiscount(item.id, Number(e.target.value))}
                              className="w-24 rounded-md border-gray-300 dark:border-gray-500 dark:bg-gray-600 dark:text-white focus:border-amber-500 focus:ring-amber-500 px-2 py-1 text-right"
                            />
                          </div>
                        </div>
                      ))}
                      <div className="flex items-center justify-between">
                        <label className="text-xs sm:text-sm text-gray-600 dark:text-gray-400">
                          Tax Rate (%)
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={100}
                          step={0.5}
                          value={taxRatePercent}
                          onChange={(e) => setTaxRatePercent(Number(e.target.value))}
                          className="w-24 rounded-md border-gray-300 dark:border-gray-500 dark:bg-gray-600 dark:text-white focus:border-amber-500 focus:ring-amber-500 px-2 py-1 text-right"
                        />
                      </div>
                      <div className="border-t dark:border-gray-500 pt-2 mt-2 space-y-1">
                        <div className="flex justify-between">
                          <span className="text-gray-600 dark:text-gray-400">Subtotal:</span>
                          <span className="text-gray-900 dark:text-white">{formatPrice(subtotal)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-600 dark:text-gray-400">Tax:</span>
                          <span className="text-gray-900 dark:text-white">{formatPrice(tax)}</span>
                        </div>
                        <div className="flex justify-between font-semibold">
                          <span className="text-gray-900 dark:text-white">Total:</span>
                          <span className="text-amber-600 dark:text-amber-400">{formatPrice(total)}</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Customer Name */}
                  <div>
                    <label className="block text-sm sm:text-base font-medium text-gray-700 dark:text-gray-300 mb-1">
                      Customer Name (Optional)
                    </label>
                    <input
                      type="text"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      className="w-full rounded-lg border-gray-300 dark:border-gray-500 dark:bg-gray-600 dark:text-white focus:border-amber-500 focus:ring-amber-500 py-3 px-4 text-base"
                      placeholder="Enter customer name"
                    />
                  </div>

                  {/* Payment Method */}
                  <div>
                    <label className="block text-sm sm:text-base font-medium text-gray-700 dark:text-gray-300 mb-2">
                      Payment Method
                    </label>
                    <div className="space-y-2">
                      {paymentMethods.map((method) => (
                        <label
                          key={method.id}
                          className="flex items-center p-3 border rounded-lg cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-600 touch-manipulation min-h-[48px]"
                        >
                          <input
                            type="radio"
                            name="payment"
                            value={method.id}
                            checked={selectedPayment === method.id}
                            onChange={(e) => setSelectedPayment(e.target.value)}
                            className="text-amber-600 focus:ring-amber-500 w-4 h-4"
                          />
                          <method.icon className="h-5 w-5 ml-3 mr-2 text-gray-600 dark:text-gray-400" />
                          <span className="text-sm sm:text-base text-gray-900 dark:text-white">{method.name}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="mt-6 flex flex-col sm:flex-row space-y-2 sm:space-y-0 sm:space-x-3">
                  <button
                    onClick={onClose}
                    className="flex-1 bg-gray-200 hover:bg-gray-300 dark:bg-gray-600 dark:hover:bg-gray-500 text-gray-800 dark:text-gray-200 font-medium py-3 px-4 rounded-lg transition-colors text-base touch-manipulation min-h-[48px]"
                  >
                    Cancel
                  </button>
                  {/* Tombol Print dihapus; cetak otomatis pada Confirm Order */}
                  <button
                    onClick={handleConfirm}
                    disabled={loading}
                    className="flex-1 bg-primary-600 hover:bg-primary-700 text-white font-medium py-3 px-4 rounded-lg transition-colors disabled:opacity-50 text-base touch-manipulation min-h-[48px]"
                  >
                    {loading ? 'Processing...' : 'Confirm Order'}
                  </button>
                </div>
              </Dialog.Panel>
            </Transition.Child>
          </div>
        </div>
      </Dialog>
    </Transition>
  )
}