export const isAndroid = () => {
  try {
    const ua = (navigator.userAgent || '').toLowerCase()
    return ua.includes('android')
  } catch {
    return false
  }
}

