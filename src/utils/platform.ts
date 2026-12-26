import { PUBLIC_ORIGIN } from '../data/legal'

/** Origins the Capacitor shells use. Nobody outside the phone can open them. */
const NATIVE_ORIGINS = ['https://localhost', 'capacitor://localhost', 'ionic://localhost']

/** Address that shared links point to. Override with VITE_PUBLIC_URL at build time. */
export function shareBaseUrl(): string {
  const configured = import.meta.env.VITE_PUBLIC_URL as string | undefined
  if (configured) return configured
  return NATIVE_ORIGINS.includes(window.location.origin) ? PUBLIC_ORIGIN : window.location.origin
}

/** Chat apps open links in their own browser, which keeps separate storage from Chrome or Safari. */
export function isChatBrowser(ua = navigator.userAgent): boolean {
  return /FBAN|FBAV|FB_IAB|Messenger|Instagram|Viber|Line\//i.test(ua)
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    const ta = document.createElement('textarea')
    ta.value = text
    ta.style.position = 'fixed'
    ta.style.opacity = '0'
    document.body.appendChild(ta)
    ta.select()
    try {
      return document.execCommand('copy')
    } catch {
      return false
    } finally {
      ta.remove()
    }
  }
}

export function downloadFile(content: string, filename: string, type: string): void {
  const url = URL.createObjectURL(new Blob([content], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 2000)
}
