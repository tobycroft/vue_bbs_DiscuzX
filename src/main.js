import { createApp } from 'vue'
import { createPinia } from 'pinia'
import '@fortawesome/fontawesome-free/css/all.min.css'
import './style.css'
import './styles/global.css'
import './styles/classic.css'
import './styles/dark.css'
import './styles/mobile.css'
import { applyInitialColorMode, applyInitialDisplayMode } from './stores/site'
import App from './App.vue'
import router from './router'

applyInitialColorMode()
applyInitialDisplayMode()

const app = createApp(App)
app.use(createPinia())
app.use(router)
app.mount('#app')
