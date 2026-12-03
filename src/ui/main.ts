import { createApp } from 'vue'
import App from './App.vue'
import { bootFailed, listenForConnectivity, listenForInstallPrompt, listenForSwUpdate, loadAll } from '@/ui/store'
import { router } from '@/ui/router'
import './tokens.css'
import './shared/ui-kit/app-button/buttons.css'
import './shared/ui-kit/dialog.css'
import './shared/ui-kit/field.css'
import './shared/ui-kit/form.css'
import './shared/ui-kit/menu.css'
import './shared/ui-kit/search.css'
import './view-transition.css'

try {
  await loadAll()
} catch (error) {
  console.error('loadAll failed', error)
  bootFailed.set(true)
}
void navigator.storage?.persist().catch(() => {})
listenForInstallPrompt()
listenForSwUpdate()
listenForConnectivity()

createApp(App).use(router).mount('#app')
