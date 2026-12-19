import { createRoot } from 'react-dom/client'
import { lazy, Suspense } from 'react'
import './styles.css'
import App from './App'

const root = createRoot(document.getElementById('root')!)
const query = new URLSearchParams(window.location.search)

if (query.has('lab')) {
  const CharacterLab = lazy(() => import('./CharacterLab'))
  root.render(
    <Suspense fallback={null}>
      <CharacterLab />
    </Suspense>,
  )
} else root.render(<App />)
