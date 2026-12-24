/** Wipe browser / Android WebView local and session storage after sign-out or account deletion. */
export async function clearClientStorage(): Promise<void> {
  try {
    localStorage.clear()
  } catch {
    /* storage blocked */
  }
  try {
    sessionStorage.clear()
  } catch {
    /* storage blocked */
  }
  try {
    if (typeof caches !== 'undefined') {
      const keys = await caches.keys()
      await Promise.all(keys.map((key) => caches.delete(key)))
    }
  } catch {
    /* Cache API unavailable */
  }
}
