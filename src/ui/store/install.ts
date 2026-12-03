import { atom } from 'nanostores'

export interface InstallPromptEvent extends Event {
  prompt(): Promise<void>
}

export const installEvent = atom<InstallPromptEvent | null>(null)

export function listenForInstallPrompt(): void {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    installEvent.set(event as InstallPromptEvent)
  })
}
