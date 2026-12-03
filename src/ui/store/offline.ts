import { atom } from 'nanostores'

export const offline = atom(typeof navigator !== 'undefined' && !navigator.onLine)

export function listenForConnectivity(): void {
  window.addEventListener('offline', () => offline.set(true))
  window.addEventListener('online', () => offline.set(false))
}
