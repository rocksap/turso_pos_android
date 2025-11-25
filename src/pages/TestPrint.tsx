import { useMemo } from 'react'
import { generateThermalReceipt, printThermalReceipt } from '../utils/thermalPrint'
import { isAndroid } from '../utils/platform'

export const TestPrint = () => {
  const sample = useMemo(() => ({
    items: [
      { id: 'a', name: 'Americano', price: 25000, quantity: 1, subtotal: 25000 },
      { id: 'b', name: 'Latte', price: 35000, quantity: 1, subtotal: 35000 },
    ],
    subtotal: 60000,
    tax: 6000,
    total: 66000,
    paymentMethod: 'qris',
    customerName: 'Test Customer',
    transactionNumber: 'TEST-PRINT-0001',
    cashierName: 'Demo Cashier'
  }), [])

  const doPrint58 = () => {
    const text = generateThermalReceipt(sample, '58mm')
    printThermalReceipt(text, '58mm')
  }

  const doPrint80 = () => {
    const text = generateThermalReceipt(sample, '80mm')
    printThermalReceipt(text, '80mm')
  }

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Test Print</h1>
      <p className="text-gray-600 dark:text-gray-400">
        {isAndroid() ? 'Perangkat Android terdeteksi. Cetak akan dialihkan ke aplikasi RawBT untuk Bluetooth.' : 'Cetak akan menggunakan dialog print browser.'}
      </p>
      <div className="flex space-x-3">
        <button
          className="px-4 py-3 rounded-lg bg-primary-600 hover:bg-primary-700 text-white"
          onClick={doPrint58}
        >
          Print 58mm
        </button>
        <button
          className="px-4 py-3 rounded-lg bg-amber-600 hover:bg-amber-700 text-white"
          onClick={doPrint80}
        >
          Print 80mm
        </button>
      </div>
      <div className="text-sm text-gray-500 dark:text-gray-400">
        Jika menggunakan Android, pastikan aplikasi RawBT terpasang dan printer bluetooth sudah dipair.
      </div>
    </div>
  )
}

