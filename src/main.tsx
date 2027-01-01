import { createRoot } from 'react-dom/client'
import '@fontsource/cairo/arabic-400.css'
import '@fontsource/cairo/latin-400.css'
import '@fontsource/cairo/arabic-700.css'
import '@fontsource/cairo/latin-700.css'
import '@fontsource/lalezar/arabic-400.css'
import '@fontsource/lalezar/latin-400.css'
import './styles.css'
import { App } from './ui/App'
import { inApp, movedTo } from './ui/native'
const to = movedTo(location, inApp())
if (to) location.replace(to)
else createRoot(document.getElementById('root')!).render(<App />)
