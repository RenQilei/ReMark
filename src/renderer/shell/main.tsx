import { createRoot } from 'react-dom/client'
import { TabShell } from './TabShell'
import '../styles/app.css'
import '../styles/themes.css'
import '../styles/settings.css'
import '../styles/shell.css'
import '../styles/updates.css'

createRoot(document.getElementById('root')!).render(<TabShell />)
