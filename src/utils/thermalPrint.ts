import { format } from 'date-fns'

interface CartItem {
  id: string
  name: string
  price: number
  quantity: number
  subtotal: number
  tax_rate?: number
}

interface ReceiptData {
  items: CartItem[]
  subtotal: number
  tax: number
  total: number
  paymentMethod: string
  customerName?: string
  transactionNumber?: string
  cashierName?: string
}

export const generateThermalReceipt = (
  data: ReceiptData,
  size: '58mm' | '80mm' = '58mm'
): string => {
  const { items, subtotal, tax, total, paymentMethod, customerName, transactionNumber, cashierName } = data
  
  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0,
    }).format(price)
  }

  const formatDate = () => {
    return format(new Date(), 'dd/MM/yyyy HH:mm:ss')
  }

  const centerText = (text: string, width: number) => {
    const padding = Math.max(0, Math.floor((width - text.length) / 2))
    return ' '.repeat(padding) + text
  }

  const rightAlign = (text: string, width: number) => {
    const padding = Math.max(0, width - text.length)
    return ' '.repeat(padding) + text
  }

  // Standard coffee shop thermal receipt width (80mm = 48 characters)
  const lineWidth = size === '58mm' ? 32 : 48
  const separator = '='.repeat(lineWidth)
  const dashes = '-'.repeat(lineWidth)

  let receipt = ''

  // Header
  receipt += centerText('KICKSTART BREW POS', lineWidth) + '\n'
  receipt += centerText('Premium Coffee Experience', lineWidth) + '\n'
  receipt += centerText('Telp: 021-12345678', lineWidth) + '\n'
  receipt += separator + '\n'

  // Transaction Info
  receipt += `No: ${transactionNumber || 'TXN-' + Date.now()}\n`
  receipt += `Date: ${formatDate()}\n`
  if (cashierName) {
    receipt += `Cashier: ${cashierName}\n`
  }
  if (customerName) {
    receipt += `Customer: ${customerName}\n`
  }
  receipt += dashes + '\n'

  // Items
  items.forEach(item => {
    const itemName = item.name.length > lineWidth - 8 
      ? item.name.substring(0, lineWidth - 11) + '...'
      : item.name
    
    receipt += `${itemName}\n`
    
    const qtyPrice = `${item.quantity}x ${formatPrice(item.price)}`
    const itemTotal = formatPrice(item.subtotal)
    const spacesNeeded = lineWidth - qtyPrice.length - itemTotal.length
    
    receipt += `${qtyPrice}${' '.repeat(Math.max(1, spacesNeeded))}${itemTotal}\n`
  })

  receipt += dashes + '\n'

  // Totals
  const subtotalLine = `Subtotal:`
  const subtotalAmount = formatPrice(subtotal)
  const subtotalSpaces = lineWidth - subtotalLine.length - subtotalAmount.length
  receipt += `${subtotalLine}${' '.repeat(Math.max(1, subtotalSpaces))}${subtotalAmount}\n`

  // Calculate average tax rate for display
  const averageTaxRate = items.length > 0 
    ? (tax / subtotal) * 100 
    : 10
  
  const taxLine = `Tax (${averageTaxRate.toFixed(1)}%):`
  const taxAmount = formatPrice(tax)
  const taxSpaces = lineWidth - taxLine.length - taxAmount.length
  receipt += `${taxLine}${' '.repeat(Math.max(1, taxSpaces))}${taxAmount}\n`

  receipt += dashes + '\n'

  const totalLine = `TOTAL:`
  const totalAmount = formatPrice(total)
  const totalSpaces = lineWidth - totalLine.length - totalAmount.length
  receipt += `${totalLine}${' '.repeat(Math.max(1, totalSpaces))}${totalAmount}\n`

  receipt += separator + '\n'

  // Payment Method
  const getReceiptPaymentLabel = (method: string) => {
    switch (method) {
      case 'cash': return 'Cash'
      case 'qris': return 'QRIS'
      case 'e_wallet': return 'Delivery'
      default: return method.toUpperCase().replace('_', ' ')
    }
  }
  const paymentMethodText = getReceiptPaymentLabel(paymentMethod)
  receipt += `Payment: ${paymentMethodText}\n`

  receipt += separator + '\n'

  // Footer
  receipt += centerText('Thank You!', lineWidth) + '\n'
  receipt += centerText('Please Come Again', lineWidth) + '\n'
  // Pastikan tidak ada baris kosong ekstra agar tidak memicu halaman kedua
  return receipt
}

export const printThermalReceipt = (receiptText: string, size: '58mm' | '80mm' = '58mm') => {
  const ua = navigator.userAgent.toLowerCase()
  const isAndroid = ua.includes('android')
  const toBase64Utf8 = (s: string) => btoa(unescape(encodeURIComponent(s)))

  // Coba cetak via RawBT (Android Bluetooth)
  if (isAndroid) {
    try {
      const rawbtUrl = `rawbt:base64,${toBase64Utf8(receiptText)}`
      window.location.href = rawbtUrl
      // Intent fallback (akan buka Play Store bila RawBT tidak terpasang)
      const textEncoded = encodeURI(receiptText)
      const intentUrl = `intent:${textEncoded}#Intent;scheme=rawbt;package=ru.a402d.rawbtprinter;end;`
      setTimeout(() => { try { window.location.href = intentUrl } catch {} }, 300)
    } catch {
      // lanjut ke popup biasa
    }
  }

  // Popup print (stabil, tidak mencetak halaman menu)
  const paperWidthMm = size === '58mm' ? 58 : 80
  const fontSizePx = size === '58mm' ? 12 : 12
  const printWindow = window.open('', 'PRINT', 'width=420,height=700')

  if (printWindow && printWindow.document) {
    try {
      printWindow.document.open()
      printWindow.document.write(createPrintContent(receiptText, paperWidthMm, fontSizePx))
      printWindow.document.close()
      printWindow.focus()
      return
    } catch {
      // fallback injeksi halaman
    }
  }

  // Fallback: injeksi ke halaman jika popup diblokir
  const container = document.createElement('div')
  container.id = 'receipt-print-root'
  container.innerHTML = `
    <div class="receipt-container">
      <pre>${receiptText}</pre>
    </div>
  `
  const style = document.createElement('style')
  style.id = 'receipt-print-style'
  style.textContent = `
    @media print {
      @page { size: ${paperWidthMm}mm auto; margin: 0; }
      html, body { margin: 0 !important; padding: 0 !important; width: 100% !important; background: white !important; overflow: hidden !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; display: flex !important; justify-content: flex-start !important; align-items: flex-start !important; }
      body * { display: none !important; }
      #receipt-print-root, #receipt-print-root * { display: block !important; visibility: visible !important; }
      #receipt-print-root { width: calc(${paperWidthMm}mm - 8mm) !important; margin: 0 !important; padding: 0 !important; page-break-inside: avoid !important; page-break-after: avoid !important; break-inside: avoid !important; }
    }
    .receipt-container {
      width: calc(${paperWidthMm}mm - 8mm);
      margin: 0;
      padding: 6mm 4mm;
      box-sizing: border-box;
      font-family: 'Courier New', monospace;
      font-size: ${fontSizePx}px;
      line-height: 1.25;
      color: black;
      background: white;
    }
    .receipt-container pre {
      margin: 0;
      white-space: pre-wrap;
      word-wrap: break-word;
      font-family: 'Courier New', monospace;
      font-size: inherit;
      line-height: inherit;
    }
  `
  document.body.appendChild(container)
  document.head.appendChild(style)

  const cleanup = () => {
    try {
      const root = document.getElementById('receipt-print-root')
      if (root) document.body.removeChild(root)
      const s = document.getElementById('receipt-print-style')
      if (s) document.head.removeChild(s)
      window.removeEventListener('afterprint', cleanup)
    } catch {}
  }
  try {
    window.addEventListener('afterprint', cleanup)
    window.print()
  } catch {
    setTimeout(cleanup, 1500)
  }
}

const createPrintContent = (receiptText: string, paperWidthMm: number = 58, fontSizePx: number = 12): string => {
  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=0" />
      <title>Receipt</title>
      <style>
        @media print { @page { size: ${paperWidthMm}mm auto; margin: 0; } body { margin: 0; padding: 0; } }
        body {
          font-family: 'Courier New', monospace;
          font-size: ${fontSizePx}px;
          line-height: 1.25;
          margin: 0; color: black; background: white;
          -webkit-print-color-adjust: exact; print-color-adjust: exact;
          display: flex; justify-content: flex-start; align-items: flex-start;
        }
        .receipt-container { width: calc(${paperWidthMm}mm - 8mm); margin: 0; padding: 6mm 4mm; background: white; box-sizing: border-box; }
        pre { margin: 0; padding: 0; white-space: pre; word-wrap: normal; font-family: 'Courier New', monospace; font-size: inherit; line-height: inherit; }
      </style>
      <script>
        document.addEventListener('DOMContentLoaded', function () {
          setTimeout(function () { try { window.print(); } catch (e) {} }, 50);
        });
      </script>
    </head>
    <body>
      <div class="receipt-container"><pre>${receiptText}</pre></div>
    </body>
    </html>
  `
}
