/**
 * Compresses an uploaded receipt photo client-side into a small JPEG data URL
 * (max 720px, ~40-140KB) safe for fast mobile sync and SQLite storage.
 */
export async function compressReceiptFile(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose an image file (JPG, PNG, or WebP).')
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result || ''))
    reader.onerror = () => reject(new Error('Could not read the selected image.'))
    reader.readAsDataURL(file)
  })

  // If already small enough (< 160KB), keep as-is
  if (dataUrl.length < 160_000) return dataUrl

  return new Promise<string>((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      const maxDim = 720
      let { width, height } = img
      if (width > maxDim || height > maxDim) {
        const scale = maxDim / Math.max(width, height)
        width = Math.round(width * scale)
        height = Math.round(height * scale)
      }
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const ctx = canvas.getContext('2d')
      if (!ctx) {
        resolve(dataUrl.slice(0, 380_000))
        return
      }
      ctx.fillStyle = '#FFFFFF'
      ctx.fillRect(0, 0, width, height)
      ctx.drawImage(img, 0, 0, width, height)
      const compressed = canvas.toDataURL('image/jpeg', 0.72)
      if (compressed.length > 400_000) {
        resolve(canvas.toDataURL('image/jpeg', 0.52))
      } else {
        resolve(compressed)
      }
    }
    img.onerror = () => reject(new Error('Could not process that image.'))
    img.src = dataUrl
  })
}

export const DEMO_SNAPSHOT_PREFIX = 'padalaplan_demo_snapshot_'

export function saveDemoSnapshot(id: string, data: unknown): void {
  try {
    localStorage.setItem(DEMO_SNAPSHOT_PREFIX + id, JSON.stringify(data))
  } catch {
    // ignore storage quota issues in demo mode
  }
}

export function loadDemoSnapshot<T>(id: string): T | null {
  try {
    const raw = localStorage.getItem(DEMO_SNAPSHOT_PREFIX + id)
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}
