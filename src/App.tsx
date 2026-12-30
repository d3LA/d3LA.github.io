import { useEffect } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { Layout } from './components/Layout'
import { pages, tabTitle } from './data/pages'
import { newAddressFor } from './oldLinks'
import { Campus } from './pages/Campus'
import { Regions } from './pages/Regions'
import { Inference } from './pages/Inference'
import { Training } from './pages/Training'
import { Center } from './pages/Center'
import { Learn } from './pages/Learn'
import { Hall } from './pages/Hall'
import { Home } from './pages/Home'
import { NotFound } from './pages/NotFound'
import { NoteDetail, NotesIndex } from './pages/Notes'
import { Projects } from './pages/Projects'
import { Rack } from './pages/Rack'
import { Stack } from './pages/Stack'
import { Systems } from './pages/Systems'
import { TryKit } from './pages/TryKit'

function Site() {
  const location = useLocation()
  const path = location.pathname.replace(/\/+$/, '') || '/'

  useEffect(() => {
    document.title = tabTitle(pages.find((page) => page.path === path))
  }, [path])

  const newAddress = newAddressFor(location)
  if (newAddress) return <Navigate to={newAddress} replace />

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Home />} />
        <Route path="/projects" element={<Projects />} />
        <Route path="/learn" element={<Learn />} />
        <Route path="/learn/:slug" element={<Learn />} />
        <Route path="/try" element={<TryKit />} />
        <Route path="/stack" element={<Stack />} />
        <Route path="/systems" element={<Systems />} />
        <Route path="/systems/gb200-nvl72" element={<Rack />} />
        <Route path="/systems/gb200-data-hall" element={<Hall />} />
        <Route path="/systems/ai-data-center" element={<Center />} />
        <Route path="/systems/ai-campus" element={<Campus />} />
        <Route path="/systems/ai-regions" element={<Regions />} />
        <Route path="/systems/ai-training" element={<Training />} />
        <Route path="/systems/ai-inference" element={<Inference />} />
        <Route path="/notes" element={<NotesIndex />} />
        <Route path="/notes/:slug" element={<NoteDetail />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <Site />
    </BrowserRouter>
  )
}
