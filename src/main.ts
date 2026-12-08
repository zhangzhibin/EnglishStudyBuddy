import { createApp } from 'vue'
import { configureTransformersEnv } from './config/hfEnv'
import { initPracticeFonts } from './composables/usePracticeFonts'
import '@fontsource/literata/latin-400.css'
import '@fontsource/literata/latin-700.css'
import '@fontsource/source-serif-4/latin-400.css'
import '@fontsource/source-serif-4/latin-700.css'
import '@fontsource/libre-baskerville/latin-400.css'
import '@fontsource/libre-baskerville/latin-700.css'
import '@fontsource/noto-serif-sc/chinese-simplified-400.css'
import '@fontsource/noto-serif-sc/chinese-simplified-700.css'
import '@fontsource/noto-sans-sc/chinese-simplified-400.css'
import '@fontsource/noto-sans-sc/chinese-simplified-700.css'
import './style.css'
import App from './App.vue'

configureTransformersEnv()
initPracticeFonts()

createApp(App).mount('#app')
