import { atom } from 'nanostores'

export const swUpdateReady = atom(false)

let applyUpdate: ((reloadPage?: boolean) => Promise<void>) | undefined

export function listenForSwUpdate(): void {
  void import('virtual:pwa-register').then(({ registerSW }) => {
    const update = registerSW({
      onNeedRefresh() {
        swUpdateReady.set(true)
      },
    })
    applyUpdate = (reloadPage?: boolean) => update(reloadPage)
  }).catch(() => {
  })
}

export async function applySwUpdate(): Promise<void> {
  swUpdateReady.set(false)
  if (applyUpdate) await applyUpdate(true)
  else window.location.reload()
}
